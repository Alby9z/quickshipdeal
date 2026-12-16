"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { adminAction, str, optStr } from "@/lib/admin-action";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { parseParisLocal } from "@/lib/paris-time";
import { CAMPAIGN_KINDS, type CampaignKind } from "@/modules/newsletter/selection";
import { addCampaignProducts, approveCampaign, cancelCampaign, createCampaign, duplicateCampaign, refreshCampaignSelection, scheduleCampaign, sendCampaign, sendTestEmail, updateCampaign, type CampaignUpdate } from "@/modules/newsletter/campaigns";
import { NEWSLETTER_TEMPLATES, type TemplateKey } from "@/modules/newsletter/templates";

const P = (id?: string) => ["/admin/newsletter", "/admin/newsletter/campagnes", ...(id ? [`/admin/newsletter/campagnes/${id}`] : [])];

export const adminUnsubscribeAction = adminAction("customer:write", async (user, f) => {
  const id = str(f, "id");
  await db.newsletterSubscriber.update({ where: { id }, data: { status: "unsubscribed", unsubscribedAt: new Date() } });
  await audit({ actorId: user.id, action: "newsletter.unsubscribe_admin", entityType: "NewsletterSubscriber", entityId: id });
  return { message: "Abonné désinscrit", revalidate: P() };
});

/** Effacement RGPD d'une adresse (droit à l'effacement). */
export const adminDeleteSubscriberAction = adminAction("customer:write", async (user, f) => {
  const id = str(f, "id");
  await db.newsletterSubscriber.delete({ where: { id } });
  await audit({ actorId: user.id, action: "newsletter.delete", entityType: "NewsletterSubscriber", entityId: id });
  return { message: "Adresse supprimée", revalidate: P() };
});

export const createCampaignAction = adminAction("promotion:write", async (user, f) => {
  const template = (str(f, "template") || "nouveautes") as TemplateKey;
  if (!(template in NEWSLETTER_TEMPLATES)) throw new AppError("Modèle inconnu");
  const kind = (str(f, "kind") || NEWSLETTER_TEMPLATES[template].kind) as CampaignKind;
  if (!(kind in CAMPAIGN_KINDS)) throw new AppError("Type de campagne invalide");
  const r = await createCampaign({ title: str(f, "title"), subject: str(f, "subject") || NEWSLETTER_TEMPLATES[template].subject, preheader: optStr(f, "preheader"), intro: optStr(f, "intro"), kind, template, sinceDays: Math.min(90, Math.max(1, Number(str(f, "sinceDays")) || 14)), categorySlugs: f.getAll("categorySlugs").map(String).filter(Boolean) }, user.id);
  revalidatePath("/admin/newsletter/campagnes");
  redirect(`/admin/newsletter/campagnes/${r.campaign.id}?cree=1`);
});

const TEXT_FIELDS = ["title", "subject", "preheader", "heroTitle", "heroText", "heroCtaLabel", "productsTitle", "selectionTitle", "closingTitle", "closingText", "template"] as const;
const MAX: Record<string, number> = { title: 120, subject: 120, preheader: 140, heroTitle: 120, heroText: 800, heroCtaLabel: 40, productsTitle: 80, selectionTitle: 80, closingTitle: 120, closingText: 500, template: 20 };

/**
 * Enregistrement d'une partie de la campagne (« section » : contenu, bannière, produits, sélection, offres).
 * Chaque formulaire n'envoie que ses champs : les autres parties restent inchangées.
 */
export const updateCampaignAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  const section = str(f, "section") || "legacy";
  const data: CampaignUpdate = {};
  if (section === "content") {
    for (const k of TEXT_FIELDS) if (f.has(k)) (data as Record<string, string | null>)[k] = (k === "subject" || k === "title" || k === "template" ? str(f, k) : optStr(f, k))?.slice(0, MAX[k]) ?? null;
  } else if (section === "banner") {
    const mode = str(f, "bannerMode");
    data.heroImage = mode === "brand" ? `brand:${str(f, "brandBanner")}` : mode === "product" ? `product:${str(f, "bannerProduct")}` : mode === "url" ? `url:${str(f, "bannerUrl")}` : "none";
  } else if (section === "products") {
    data.productIds = f.getAll("productIds").map(String);
  } else if (section === "selection") {
    data.selectionProductIds = f.getAll("selectionProductIds").map(String);
    data.selectionCategorySlugs = f.getAll("selectionCategorySlugs").map(String);
  } else if (section === "offers") {
    data.promotionIds = f.getAll("promotionIds").map(String);
    data.couponIds = f.getAll("couponIds").map(String);
  } else {
    Object.assign(data, { subject: str(f, "subject"), preheader: optStr(f, "preheader"), intro: optStr(f, "intro"), productIds: f.getAll("productIds").map(String) });
  }
  await updateCampaign(id, data, user.id);
  if (section === "offers") {
    const saved = await savedOffersLabel(data.promotionIds ?? [], data.couponIds ?? []);
    return { message: `Offres enregistrées : ${saved || "aucune"}. L'aperçu et le prochain test reprennent cette sélection.`, revalidate: P(id) };
  }
  return { message: "Enregistré (brouillon : à approuver de nouveau avant envoi)", revalidate: P(id) };
});

export const addCampaignProductsAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  const target = str(f, "target") === "selection" ? "selection" : "products";
  const n = await addCampaignProducts(id, target, f.getAll("add").map(String), user.id);
  return { message: `${n} produit(s) ajouté(s) au bloc « ${target === "selection" ? "Sélection du moment" : "Nouveautés et arrivages"} »`, revalidate: P(id) };
});

export const sendTestCampaignAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  const to = str(f, "to") || user.email;
  await sendTestEmail(id, to, { id: user.id, email: user.email });
  return { message: `E-mail de test envoyé à ${to} (objet préfixé [TEST]). Aucun abonné n'a reçu cet e-mail.`, revalidate: P(id) };
});

export const duplicateCampaignAction = adminAction("promotion:write", async (user, f) => {
  const copy = await duplicateCampaign(str(f, "id"), user.id);
  revalidatePath("/admin/newsletter/campagnes");
  redirect(`/admin/newsletter/campagnes/${copy.id}?cree=1`);
});

export const refreshCampaignAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  const products = await refreshCampaignSelection(id, user.id);
  return { message: `Sélection recalculée : ${products.length} produit(s)`, revalidate: P(id) };
});

export const scheduleCampaignAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  await scheduleCampaign(id, parseParisLocal(str(f, "scheduledAt")), user.id);
  return { message: "Programmation enregistrée (aucun envoi tant que l'envoi n'est pas activé)", revalidate: P(id) };
});

export const approveCampaignAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  await approveCampaign(id, user.id);
  return { message: "Campagne approuvée", revalidate: P(id) };
});

export const cancelCampaignAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  await cancelCampaign(id, user.id);
  return { message: "Campagne annulée", revalidate: P(id) };
});

/** Bouton d'envoi : refusé tant que l'exploitant n'a pas activé l'envoi et configuré Resend. */
export const sendCampaignAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  const r = await sendCampaign(id, user.id);
  return { message: `Envoyée à ${r.delivered} / ${r.recipients} abonné(s)`, revalidate: P(id) };
});

/** Interrupteur général d'envoi : à activer par l'exploitant seulement après validation de Resend. */
export const newsletterSendingAction = adminAction("settings:write", async (user, f) => {
  const { getSetting, setSetting } = await import("@/modules/settings/service");
  const enable = str(f, "enable") === "1";
  if (enable && str(f, "confirm") !== "ACTIVER") throw new AppError("Tapez ACTIVER pour confirmer.");
  const s = await getSetting("newsletter");
  await setSetting("newsletter", { ...s, sendingEnabled: enable }, user.id);
  await audit({ actorId: user.id, action: enable ? "newsletter.sending_on" : "newsletter.sending_off", entityType: "AppSetting", entityId: "newsletter" });
  return { message: enable ? "Envoi des newsletters activé" : "Envoi des newsletters désactivé", revalidate: P() };
});

/** Préparation automatique de brouillons périodiques (jamais d'envoi automatique). */
export const newsletterAutoDraftAction = adminAction("settings:write", async (user, f) => {
  const { getSetting, setSetting } = await import("@/modules/settings/service");
  const s = await getSetting("newsletter");
  const autoDraft = {
    enabled: f.get("enabled") === "on",
    frequency: str(f, "frequency") === "mensuelle" ? ("mensuelle" as const) : ("hebdomadaire" as const),
    weekday: Math.min(7, Math.max(1, Number(str(f, "weekday")) || 2)),
    hour: Math.min(23, Math.max(0, Number(str(f, "hour")) || 0)),
    template: (str(f, "template") in NEWSLETTER_TEMPLATES ? str(f, "template") : "nouveautes") as TemplateKey,
  };
  await setSetting("newsletter", { ...s, autoDraft }, user.id);
  await audit({ actorId: user.id, action: "newsletter.auto_draft_settings", entityType: "AppSetting", entityId: "newsletter", changes: autoDraft });
  return { message: autoDraft.enabled ? "Préparation automatique activée (brouillons uniquement)" : "Préparation automatique désactivée", revalidate: P() };
});

/** Libellé des offres réellement enregistrées sur la campagne (codes puis promotions), pour la confirmation. */
async function savedOffersLabel(promotionIds: string[], couponIds: string[]) {
  const [coupons, promos] = await Promise.all([
    couponIds.length ? db.coupon.findMany({ where: { id: { in: couponIds } }, select: { id: true, code: true } }) : [],
    promotionIds.length ? db.promotion.findMany({ where: { id: { in: promotionIds } }, select: { id: true, name: true, badgeLabel: true } }) : [],
  ]);
  return [...coupons.map((k) => k.code), ...promos.map((p) => p.badgeLabel || p.name)].join(", ");
}
