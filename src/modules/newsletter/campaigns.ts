import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { getSetting } from "@/modules/settings/service";
import { deliverViaResend } from "@/integrations/resend/client";
import { renderCampaignEmail } from "./render";
import { revalidateSelection, selectCampaignProducts, type CampaignKind } from "./selection";
import { parsePreferences, type Topic } from "./subscribers";

/**
 * Campagnes newsletter : brouillon → (programmée) → approuvée → envoyée.
 * ENVOI BLOQUÉ tant que les trois verrous ne sont pas levés par l'exploitant :
 * 1. réglage newsletter.sendingEnabled activé ; 2. Resend configuré (clé + expéditeur) ; 3. campagne approuvée.
 */
export async function sendingStatus() {
  const s = await getSetting("newsletter");
  const resend = !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
  const reasons: string[] = [];
  if (!s.sendingEnabled) reasons.push("Envoi des newsletters désactivé (réglage à activer après validation de Resend).");
  if (!resend) reasons.push("Resend non configuré (RESEND_API_KEY / EMAIL_FROM).");
  return { enabled: s.sendingEnabled && resend, reasons };
}

const TOPIC_OF: Record<CampaignKind, Topic> = { new_published: "nouveautes", new_imported: "nouveautes", category: "nouveautes", promotions: "promotions", trending: "selection", custom: "selection" };

export async function createCampaign(input: { title: string; subject: string; preheader?: string | null; intro?: string | null; kind: CampaignKind; sinceDays: number; categorySlugs: string[] }, actorId: string) {
  if (!input.subject.trim() || !input.title.trim()) throw new AppError("Nom et objet requis.");
  const { maxProducts } = await getSetting("newsletter");
  const products = await selectCampaignProducts({ ...input, limit: maxProducts });
  const c = await db.newsletterCampaign.create({ data: { ...input, productIds: products.map((p) => p.id), createdById: actorId } });
  await audit({ actorId, action: "newsletter.campaign_create", entityType: "NewsletterCampaign", entityId: c.id, changes: { kind: input.kind, products: products.length } });
  return { campaign: c, products };
}

async function editable(id: string) {
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  if (["sending", "sent", "cancelled"].includes(c.status)) throw new AppError("Cette campagne n'est plus modifiable.");
  return c;
}

export async function refreshCampaignSelection(id: string, actorId: string) {
  const c = await editable(id);
  const { maxProducts } = await getSetting("newsletter");
  const products = await selectCampaignProducts({ kind: c.kind as CampaignKind, sinceDays: c.sinceDays, categorySlugs: c.categorySlugs, limit: maxProducts, productIds: c.productIds });
  // Toute modification annule l'approbation : la campagne doit être revue avant envoi.
  await db.newsletterCampaign.update({ where: { id }, data: { productIds: products.map((p) => p.id), status: c.status === "approved" ? "draft" : c.status, approvedAt: null, approvedById: null } });
  await audit({ actorId, action: "newsletter.campaign_refresh", entityType: "NewsletterCampaign", entityId: id, changes: { products: products.length } });
  return products;
}

export async function updateCampaign(id: string, data: { subject?: string; preheader?: string | null; intro?: string | null; productIds?: string[] }, actorId: string) {
  const c = await editable(id);
  await db.newsletterCampaign.update({ where: { id }, data: { ...data, status: c.status === "approved" ? "draft" : c.status, approvedAt: null, approvedById: null } });
  await audit({ actorId, action: "newsletter.campaign_update", entityType: "NewsletterCampaign", entityId: id });
}

export async function scheduleCampaign(id: string, at: Date | null, actorId: string) {
  const c = await editable(id);
  if (at && at <= new Date()) throw new AppError("La date d'envoi doit être dans le futur.");
  await db.newsletterCampaign.update({ where: { id }, data: { scheduledAt: at, status: c.status === "approved" ? "approved" : at ? "scheduled" : "draft" } });
  await audit({ actorId, action: "newsletter.campaign_schedule", entityType: "NewsletterCampaign", entityId: id, changes: { at: at?.toISOString() ?? null } });
}

/** Validation explicite par l'exploitant, après prévisualisation. */
export async function approveCampaign(id: string, actorId: string) {
  const c = await editable(id);
  const products = await revalidateSelection(c.productIds);
  if (products.length === 0) throw new AppError("Aucun produit promouvable dans cette campagne.");
  await db.newsletterCampaign.update({ where: { id }, data: { status: "approved", approvedAt: new Date(), approvedById: actorId, productIds: products.map((p) => p.id) } });
  await audit({ actorId, action: "newsletter.campaign_approve", entityType: "NewsletterCampaign", entityId: id });
}

export async function cancelCampaign(id: string, actorId: string) {
  await editable(id);
  await db.newsletterCampaign.update({ where: { id }, data: { status: "cancelled" } });
  await audit({ actorId, action: "newsletter.campaign_cancel", entityType: "NewsletterCampaign", entityId: id });
}

/** Rendu pour la prévisualisation (liens personnels factices). */
export async function previewCampaign(id: string) {
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  const [products, business] = await Promise.all([revalidateSelection(c.productIds), getSetting("business")]);
  const url = siteUrl();
  return { campaign: c, products, removed: c.productIds.length - products.length, ...renderCampaignEmail(c, products, { siteUrl: url, business, unsubscribeUrl: `${url}/newsletter/desinscription?t=apercu`, preferencesUrl: `${url}/newsletter/preferences?t=apercu` }) };
}

/** Destinataires : abonnés confirmés dont les préférences couvrent le thème (et la catégorie si précisée). */
export async function campaignRecipients(c: { kind: string; categorySlugs: string[] }) {
  const subs = await db.newsletterSubscriber.findMany({ where: { status: "confirmed", unsubscribeToken: { not: null } }, select: { id: true, email: true, unsubscribeToken: true, preferences: true } });
  const topic = TOPIC_OF[c.kind as CampaignKind] ?? "selection";
  return subs.filter((s) => {
    const p = parsePreferences(s.preferences);
    if (!p.topics.includes(topic)) return false;
    return p.categories.length === 0 || c.categorySlugs.length === 0 || c.categorySlugs.some((x) => p.categories.includes(x));
  });
}

/**
 * Pause entre deux envois de campagne : Resend limite le débit par seconde (2 req/s par défaut).
 * Réglable par NEWSLETTER_SEND_INTERVAL_MS ; 0 pendant les tests.
 */
export function sendIntervalMs() {
  const raw = process.env.NEWSLETTER_SEND_INTERVAL_MS;
  const v = raw !== undefined && raw !== "" ? Number(raw) : process.env.NODE_ENV === "test" ? 0 : 550;
  return Number.isFinite(v) && v >= 0 ? Math.min(v, 10_000) : 550;
}
const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
const isRateLimited = (res: { status: string; error?: string }) => res.status === "error" && /rate_limit|too many requests|429/i.test(res.error ?? "");

/** En-têtes de désinscription en un clic (RFC 8058), exigés par Gmail et Yahoo pour les envois en nombre. */
export function unsubscribeHeaders(url: string, token: string) {
  return { "List-Unsubscribe": `<${url}/api/newsletter/unsubscribe?t=${encodeURIComponent(token)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}

/** Envoi d'une campagne approuvée. Refusé tant que l'envoi n'est pas activé par l'exploitant. */
export async function sendCampaign(id: string, actorId: string | null) {
  const status = await sendingStatus();
  if (!status.enabled) throw new AppError(`Envoi impossible : ${status.reasons.join(" ")}`);
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  if (c.status !== "approved") throw new AppError("La campagne doit être approuvée avant l'envoi.");
  const claimed = await db.newsletterCampaign.updateMany({ where: { id, status: "approved" }, data: { status: "sending" } });
  if (claimed.count === 0) throw new AppError("Envoi déjà en cours.");
  const [products, business, recipients] = await Promise.all([revalidateSelection(c.productIds), getSetting("business"), campaignRecipients(c)]);
  if (products.length === 0) {
    await db.newsletterCampaign.update({ where: { id }, data: { status: "draft" } });
    throw new AppError("Plus aucun produit promouvable : campagne remise en brouillon.");
  }
  const url = siteUrl();
  const interval = sendIntervalMs();
  let delivered = 0;
  for (const [i, r] of recipients.entries()) {
    if (i > 0) await sleep(interval);
    const token = r.unsubscribeToken!;
    const mail = renderCampaignEmail(c, products, { siteUrl: url, business, unsubscribeUrl: `${url}/newsletter/desinscription?t=${token}`, preferencesUrl: `${url}/newsletter/preferences?t=${token}` });
    const msg = { to: r.email, subject: mail.subject, html: mail.html, idempotencyKey: `newsletter:${c.id}:${r.id}`, headers: unsubscribeHeaders(url, token) };
    let res = await deliverViaResend(msg);
    // Limite de débit atteinte : une seule nouvelle tentative après une pause (même clé d'idempotence, pas de doublon).
    if (isRateLimited(res)) {
      await sleep(interval > 0 ? Math.max(1_000, interval * 2) : 0);
      res = await deliverViaResend(msg);
    }
    if (res.status === "sent") delivered++;
  }
  await db.newsletterCampaign.update({ where: { id }, data: { status: "sent", sentAt: new Date(), recipients: recipients.length, delivered } });
  await audit({ actorId, action: "newsletter.campaign_send", entityType: "NewsletterCampaign", entityId: id, changes: { recipients: recipients.length, delivered } });
  return { recipients: recipients.length, delivered };
}

/** Campagnes approuvées dont l'heure est passée. Ne fait rien tant que l'envoi est désactivé. */
export async function dispatchDueCampaigns(now = new Date()) {
  const status = await sendingStatus();
  if (!status.enabled) return { skipped: true, reasons: status.reasons, sent: 0 };
  const due = await db.newsletterCampaign.findMany({ where: { status: "approved", scheduledAt: { lte: now } }, select: { id: true } });
  let sent = 0;
  for (const c of due) {
    await sendCampaign(c.id, null);
    sent++;
  }
  return { skipped: false, reasons: [], sent };
}
