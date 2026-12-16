import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { getSetting } from "@/modules/settings/service";
import { deliverViaResend } from "@/integrations/resend/client";
import type { NewsletterCampaign } from "@prisma/client";
import { env } from "@/lib/env";
import { renderCampaignEmail } from "./render";
import { revalidateSelection, selectCampaignProducts, type CampaignKind } from "./selection";
import { parsePreferences, type Topic } from "./subscribers";
import { BRAND_BANNERS, NEWSLETTER_TEMPLATES, parseHeroImage, templateOf, type TemplateKey } from "./templates";
import { loadCampaignOffers, shippingOffer } from "./offers";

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

export type CampaignCreateInput = {
  title: string;
  subject: string;
  preheader?: string | null;
  intro?: string | null;
  kind: CampaignKind;
  sinceDays: number;
  categorySlugs: string[];
  template?: TemplateKey;
};

/**
 * Création en brouillon. Le modèle choisi pré-remplit bannière, textes et ordre des blocs (modifiables ensuite) ;
 * la sélection automatique de départ vient du catalogue réel.
 */
export async function createCampaign(input: CampaignCreateInput, actorId: string | null) {
  if (!input.subject.trim() || !input.title.trim()) throw new AppError("Nom et objet requis.");
  const tplKey: TemplateKey = input.template && input.template in NEWSLETTER_TEMPLATES ? input.template : "nouveautes";
  const tpl = NEWSLETTER_TEMPLATES[tplKey];
  const { maxProducts } = await getSetting("newsletter");
  const products = await selectCampaignProducts({ ...input, limit: maxProducts });
  const { template: _t, ...rest } = input;
  void _t;
  const c = await db.newsletterCampaign.create({
    data: {
      ...rest,
      preheader: input.preheader || tpl.preheader,
      template: tplKey,
      heroImage: `brand:${tpl.banner}`,
      heroTitle: tpl.heroTitle,
      heroText: input.intro || tpl.heroText,
      heroCtaLabel: tpl.heroCtaLabel,
      productsTitle: tpl.productsTitle,
      selectionTitle: tpl.selectionTitle,
      selectionCategorySlugs: input.categorySlugs,
      closingTitle: tpl.closingTitle,
      closingText: tpl.closingText,
      productIds: products.map((p) => p.id),
      createdById: actorId,
    },
  });
  await audit({ actorId, action: "newsletter.campaign_create", entityType: "NewsletterCampaign", entityId: c.id, changes: { kind: input.kind, template: tplKey, products: products.length } });
  return { campaign: c, products };
}

/** Duplique une campagne (historique réutilisable) : nouveau brouillon, mêmes contenus, statistiques à zéro. */
export async function duplicateCampaign(id: string, actorId: string) {
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  const copy = await db.newsletterCampaign.create({
    data: {
      title: `${c.title} (copie)`.slice(0, 120), subject: c.subject, preheader: c.preheader, intro: c.intro, kind: c.kind, categorySlugs: c.categorySlugs, sinceDays: c.sinceDays, productIds: c.productIds,
      template: c.template, heroImage: c.heroImage, heroTitle: c.heroTitle, heroText: c.heroText, heroCtaLabel: c.heroCtaLabel, productsTitle: c.productsTitle,
      selectionTitle: c.selectionTitle, selectionProductIds: c.selectionProductIds, selectionCategorySlugs: c.selectionCategorySlugs, promotionIds: c.promotionIds, couponIds: c.couponIds,
      closingTitle: c.closingTitle, closingText: c.closingText, createdById: actorId,
    },
  });
  await audit({ actorId, action: "newsletter.campaign_duplicate", entityType: "NewsletterCampaign", entityId: copy.id, changes: { from: id } });
  return copy;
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

export type CampaignUpdate = Partial<Pick<NewsletterCampaign,
  "subject" | "preheader" | "intro" | "heroImage" | "heroTitle" | "heroText" | "heroCtaLabel" | "productsTitle" | "selectionTitle" | "closingTitle" | "closingText" | "template" | "title"
  | "productIds" | "selectionProductIds" | "selectionCategorySlugs" | "promotionIds" | "couponIds">>;

/** Toute modification annule l'approbation : la campagne doit être relue et approuvée de nouveau. */
export async function updateCampaign(id: string, data: CampaignUpdate, actorId: string) {
  const c = await editable(id);
  if (data.template && !(data.template in NEWSLETTER_TEMPLATES)) throw new AppError("Modèle inconnu.");
  if (data.heroImage && parseHeroImage(data.heroImage).type === "none" && data.heroImage !== "none") throw new AppError("Bannière invalide : choisissez un visuel de marque, un produit ou une adresse https://.");
  if (data.subject !== undefined && !data.subject.trim()) throw new AppError("L'objet est requis.");
  const { maxProducts } = await getSetting("newsletter");
  const dedupe = (a?: string[]) => (a ? [...new Set(a.filter(Boolean))] : undefined);
  const next = { ...data, productIds: dedupe(data.productIds)?.slice(0, maxProducts), selectionProductIds: dedupe(data.selectionProductIds)?.slice(0, 12), selectionCategorySlugs: dedupe(data.selectionCategorySlugs)?.slice(0, 8), promotionIds: dedupe(data.promotionIds), couponIds: dedupe(data.couponIds) };
  await db.newsletterCampaign.update({ where: { id }, data: { ...next, status: c.status === "approved" ? "draft" : c.status, approvedAt: null, approvedById: null } });
  await audit({ actorId, action: "newsletter.campaign_update", entityType: "NewsletterCampaign", entityId: id, changes: { fields: Object.keys(data) } });
}

/** Ajoute des produits du catalogue (publiés, disponibles, avec photo) à un bloc de la campagne. */
export async function addCampaignProducts(id: string, target: "products" | "selection", productIds: string[], actorId: string) {
  const c = await editable(id);
  const valid = (await revalidateSelection([...new Set(productIds)])).map((p) => p.id);
  if (!valid.length) throw new AppError("Aucun produit promouvable dans la sélection (publié, disponible, avec photo).");
  const current = target === "products" ? c.productIds : c.selectionProductIds;
  await updateCampaign(id, target === "products" ? { productIds: [...current, ...valid] } : { selectionProductIds: [...current, ...valid] }, actorId);
  return valid.length;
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
  const [products, selection] = await Promise.all([revalidateSelection(c.productIds), revalidateSelection(c.selectionProductIds)]);
  if (products.length === 0 && selection.length === 0) throw new AppError("Aucun produit promouvable dans cette campagne.");
  await db.newsletterCampaign.update({ where: { id }, data: { status: "approved", approvedAt: new Date(), approvedById: actorId, productIds: products.map((p) => p.id), selectionProductIds: selection.map((p) => p.id) } });
  await audit({ actorId, action: "newsletter.campaign_approve", entityType: "NewsletterCampaign", entityId: id });
}

export async function cancelCampaign(id: string, actorId: string) {
  await editable(id);
  await db.newsletterCampaign.update({ where: { id }, data: { status: "cancelled" } });
  await audit({ actorId, action: "newsletter.campaign_cancel", entityType: "NewsletterCampaign", entityId: id });
}

/** Bannière effective : visuel de marque hébergé sur le site, photo d'un produit publié, ou adresse https. */
async function resolveHero(c: Pick<NewsletterCampaign, "heroImage" | "template" | "heroTitle" | "subject">, url: string) {
  const h = c.heroImage == null ? { type: "brand" as const, key: templateOf(c.template).banner } : parseHeroImage(c.heroImage);
  if (h.type === "brand") return { url: `${url}${BRAND_BANNERS[h.key].file}`, alt: BRAND_BANNERS[h.key].alt, href: "/boutique" };
  if (h.type === "url") return { url: h.url, alt: c.heroTitle || c.subject, href: "/boutique" };
  if (h.type === "product") {
    const [p] = await revalidateSelection([h.id]);
    return p?.image ? { url: p.image.url, alt: p.image.alt || p.name, href: `/produit/${p.slug}` } : null;
  }
  return null;
}

/**
 * Prépare tout le contenu réel d'une campagne (produits revérifiés, sélection, univers, offres actives,
 * livraison, coordonnées) et rend l'e-mail pour un jeu de liens personnels donné.
 */
export async function buildCampaign(c: NewsletterCampaign) {
  const url = siteUrl();
  const shipping = await shippingOffer();
  const [products, selection, cats, offers, business, store, hero] = await Promise.all([
    revalidateSelection(c.productIds),
    revalidateSelection(c.selectionProductIds.filter((x) => !c.productIds.includes(x))),
    c.selectionCategorySlugs.length ? db.category.findMany({ where: { slug: { in: c.selectionCategorySlugs }, isVisible: true }, select: { name: true, slug: true } }) : [],
    loadCampaignOffers(c.promotionIds, c.couponIds, new Date(), shipping),
    getSetting("business"),
    getSetting("store"),
    resolveHero(c, url),
  ]);
  const categories = c.selectionCategorySlugs.map((sl) => cats.find((x) => x.slug === sl)).filter((x): x is NonNullable<typeof x> => !!x);
  const render = (links: { unsubscribeUrl: string; preferencesUrl: string }) =>
    renderCampaignEmail(c, products, { siteUrl: url, business, ...links }, { hero, selection, categories, offers, shipping, returnWindowDays: store.returnWindowDays });
  return { url, products, selection, categories, offers, shipping, hero, render };
}

/** Jeton factice des aperçus et des tests envoyés à une adresse non abonnée. */
export const TEST_TOKEN = "apercu";

const personalLinks = (url: string, token: string, campaignId?: string) => ({
  unsubscribeUrl: `${url}/newsletter/desinscription?t=${encodeURIComponent(token)}${campaignId ? `&c=${encodeURIComponent(campaignId)}` : ""}`,
  preferencesUrl: `${url}/newsletter/preferences?t=${encodeURIComponent(token)}`,
});

/** Rendu pour la prévisualisation (liens personnels factices). */
export async function previewCampaign(id: string) {
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  const b = await buildCampaign(c);
  const mail = b.render(personalLinks(b.url, TEST_TOKEN));
  const removed = c.productIds.length - b.products.length + Math.max(0, c.selectionProductIds.filter((x) => !c.productIds.includes(x)).length - b.selection.length);
  const droppedOffers = c.promotionIds.length + c.couponIds.length - b.offers.length;
  return { campaign: c, products: b.products, selection: b.selection, categories: b.categories, offers: b.offers, shipping: b.shipping, hero: b.hero, removed, droppedOffers, ...mail };
}

/**
 * E-mail de test : uniquement vers l'adresse de l'administrateur connecté ou une adresse de la liste de test
 * (EMAIL_TEST_ALLOWLIST / NEWSLETTER_TEST_RECIPIENTS). Jamais vers les abonnés, n'importe quel statut de campagne,
 * objet préfixé [TEST]. Exige Resend configuré ; ne dépend pas de l'interrupteur d'envoi des campagnes, qui
 * ne concerne que les envois aux abonnés. Limité à 10 tests par heure.
 */
export function testRecipientAllowed(to: string, staffEmail: string | null | undefined) {
  const a = to.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a)) return false;
  if (staffEmail && a === staffEmail.trim().toLowerCase()) return true;
  const list = [process.env.NEWSLETTER_TEST_RECIPIENTS, env().EMAIL_TEST_ALLOWLIST].filter(Boolean).join(",");
  return list.split(",").map((x) => x.trim().toLowerCase()).filter((x) => x && !x.includes("*")).includes(a);
}

export async function sendTestEmail(id: string, to: string, actor: { id: string; email?: string | null }) {
  const address = to.trim().toLowerCase();
  if (!testRecipientAllowed(address, actor.email)) throw new AppError("Adresse de test non autorisée : utilisez votre adresse d'administrateur ou une adresse de la liste de test (NEWSLETTER_TEST_RECIPIENTS).");
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) throw new AppError("Resend non configuré (RESEND_API_KEY / EMAIL_FROM) : test impossible.");
  const recent = await db.auditLog.count({ where: { action: "newsletter.campaign_test", createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
  if (recent >= 10) throw new AppError("Limite atteinte : 10 e-mails de test par heure.");
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  const b = await buildCampaign(c);
  if (!b.products.length && !b.selection.length) throw new AppError("Ajoutez au moins un produit avant l'envoi de test.");
  // Si l'adresse de test est elle-même abonnée confirmée, ses vrais liens personnels sont utilisés : le parcours
  // désinscription / préférences peut être vérifié de bout en bout (sans identifiant de campagne : aucune statistique).
  const self = await db.newsletterSubscriber.findFirst({ where: { email: address, status: "confirmed", unsubscribeToken: { not: null } }, select: { unsubscribeToken: true } });
  const mail = b.render(personalLinks(b.url, self?.unsubscribeToken ?? TEST_TOKEN));
  const res = await deliverViaResend({ to: address, subject: `[TEST] ${mail.subject}`, html: mail.html, text: mail.text, idempotencyKey: `newsletter-test:${c.id}:${address}:${Date.now()}` });
  await audit({ actorId: actor.id, action: "newsletter.campaign_test", entityType: "NewsletterCampaign", entityId: id, changes: { to: address, status: res.status } });
  if (res.status !== "sent") throw new AppError(`Test non envoyé : ${"error" in res && res.error ? res.error : res.status === "not_configured" ? "Resend non configuré" : res.status}`);
  await db.newsletterCampaign.update({ where: { id }, data: { lastTestAt: new Date(), lastTestTo: address } });
  return res;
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
export function unsubscribeHeaders(url: string, token: string, campaignId?: string) {
  return { "List-Unsubscribe": `<${url}/api/newsletter/unsubscribe?t=${encodeURIComponent(token)}${campaignId ? `&c=${encodeURIComponent(campaignId)}` : ""}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}

/**
 * Envoi d'une campagne approuvée. Refusé tant que l'envoi n'est pas activé par l'exploitant.
 * Chaque destinataire donne lieu à un NewsletterDelivery (base des statistiques) ; un destinataire déjà servi
 * pour cette campagne n'est jamais relancé (reprise sans doublon après une interruption).
 */
export async function sendCampaign(id: string, actorId: string | null) {
  const status = await sendingStatus();
  if (!status.enabled) throw new AppError(`Envoi impossible : ${status.reasons.join(" ")}`);
  const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id } });
  // Un envoi interrompu (délai de la fonction dépassé) reste « sending » : il peut être repris après 10 min,
  // sans doublon grâce aux envois déjà enregistrés.
  const stale = new Date(Date.now() - 10 * 60_000);
  const resumable = c.status === "sending" && c.updatedAt < stale;
  if (c.status !== "approved" && !resumable) throw new AppError(c.status === "sending" ? "Envoi déjà en cours." : "La campagne doit être approuvée avant l'envoi.");
  const claimed = await db.newsletterCampaign.updateMany({ where: { id, OR: [{ status: "approved" }, { status: "sending", updatedAt: { lt: stale } }] }, data: { status: "sending" } });
  if (claimed.count === 0) throw new AppError("Envoi déjà en cours.");
  const [b, recipients, already] = await Promise.all([buildCampaign(c), campaignRecipients(c), db.newsletterDelivery.findMany({ where: { campaignId: id }, select: { email: true } })]);
  if (b.products.length === 0 && b.selection.length === 0) {
    await db.newsletterCampaign.update({ where: { id }, data: { status: "draft" } });
    throw new AppError("Plus aucun produit promouvable : campagne remise en brouillon.");
  }
  // Aucun abonné confirmé concerné : rien ne part et la campagne reste approuvée (pas de faux « envoyée »).
  if (recipients.length === 0 && already.length === 0) {
    await db.newsletterCampaign.update({ where: { id }, data: { status: "approved" } });
    throw new AppError("Aucun abonné confirmé ne correspond à cette campagne : rien n'a été envoyé. La campagne reste approuvée.");
  }
  const done = new Set(already.map((d) => d.email));
  const interval = sendIntervalMs();
  let sentNow = 0;
  for (const r of recipients) {
    if (done.has(r.email)) continue;
    if (sentNow > 0) await sleep(interval);
    const token = r.unsubscribeToken!;
    const mail = b.render(personalLinks(b.url, token, c.id));
    const msg = { to: r.email, subject: mail.subject, html: mail.html, text: mail.text, idempotencyKey: `newsletter:${c.id}:${r.id}`, headers: unsubscribeHeaders(b.url, token, c.id) };
    let res = await deliverViaResend(msg);
    // Limite de débit atteinte : une seule nouvelle tentative après une pause (même clé d'idempotence, pas de doublon).
    if (isRateLimited(res)) {
      await sleep(interval > 0 ? Math.max(1_000, interval * 2) : 0);
      res = await deliverViaResend(msg);
    }
    sentNow++;
    const data = { campaignId: id, subscriberId: r.id, email: r.email, status: res.status === "sent" ? "sent" : res.status === "blocked" ? "blocked" : "failed", resendId: res.status === "sent" ? (res.id ?? null) : null, error: "error" in res ? (res.error ?? null)?.slice(0, 500) : null };
    // Identifiant Resend déjà connu (renvoi idempotent) : l'envoi est enregistré sans lui plutôt que perdu.
    // Une course entre deux envois est arrêtée par l'unicité (campagne, e-mail).
    await db.newsletterDelivery.create({ data }).catch(() => db.newsletterDelivery.create({ data: { ...data, resendId: null } }).catch(() => undefined));
  }
  const delivered = await db.newsletterDelivery.count({ where: { campaignId: id, status: "sent" } });
  await db.newsletterCampaign.update({ where: { id }, data: { status: "sent", sentAt: new Date(), recipients: recipients.length, delivered } });
  await audit({ actorId, action: "newsletter.campaign_send", entityType: "NewsletterCampaign", entityId: id, changes: { recipients: recipients.length, delivered } });
  return { recipients: recipients.length, delivered };
}

/** Statistiques d'une campagne, recalculées depuis les envois et les événements Resend reçus par le webhook. */
export async function campaignStats(id: string) {
  const [g, opened, clicked, bounced, complained, unsub, delivered] = await Promise.all([
    db.newsletterDelivery.groupBy({ by: ["status"], where: { campaignId: id }, _count: true }),
    db.newsletterDelivery.count({ where: { campaignId: id, openedAt: { not: null } } }),
    db.newsletterDelivery.count({ where: { campaignId: id, clickedAt: { not: null } } }),
    db.newsletterDelivery.count({ where: { campaignId: id, bouncedAt: { not: null } } }),
    db.newsletterDelivery.count({ where: { campaignId: id, complainedAt: { not: null } } }),
    db.newsletterDelivery.count({ where: { campaignId: id, unsubscribedAt: { not: null } } }),
    db.newsletterDelivery.count({ where: { campaignId: id, deliveredAt: { not: null } } }),
  ]);
  const n = (s: string) => g.find((x) => x.status === s)?._count ?? 0;
  const sent = n("sent");
  const rate = (x: number) => (sent ? Math.round((x / sent) * 1000) / 10 : null);
  return { sent, failed: n("failed"), blocked: n("blocked"), delivered, opened, clicked, bounced, complained, unsubscribed: unsub, openRate: rate(opened), clickRate: rate(clicked), tracked: opened + clicked + delivered > 0 };
}

/** Désinscription attribuée à une campagne (lien de l'e-mail avec ?c=). */
export async function recordCampaignUnsubscribe(campaignId: string | null | undefined, email: string) {
  if (!campaignId) return;
  await db.newsletterDelivery.updateMany({ where: { campaignId, email, unsubscribedAt: null }, data: { unsubscribedAt: new Date() } });
}

/** Campagnes approuvées dont l'heure est passée. Ne fait rien tant que l'envoi est désactivé. */
export async function dispatchDueCampaigns(now = new Date()) {
  const status = await sendingStatus();
  if (!status.enabled) return { skipped: true, reasons: status.reasons, sent: 0 };
  const due = await db.newsletterCampaign.findMany({ where: { status: "approved", scheduledAt: { lte: now } }, select: { id: true } });
  let sent = 0;
  const errors: string[] = [];
  for (const c of due) {
    try {
      await sendCampaign(c.id, null);
      sent++;
    } catch (e) {
      errors.push(`${c.id}: ${(e as Error).message}`);
    }
  }
  return { skipped: false, reasons: [], sent, errors };
}
