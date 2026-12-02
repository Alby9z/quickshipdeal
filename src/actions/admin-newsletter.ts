"use server";

import { adminAction, str, optStr } from "@/lib/admin-action";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { parseParisLocal } from "@/lib/paris-time";
import { CAMPAIGN_KINDS, type CampaignKind } from "@/modules/newsletter/selection";
import { approveCampaign, cancelCampaign, createCampaign, refreshCampaignSelection, scheduleCampaign, sendCampaign, updateCampaign } from "@/modules/newsletter/campaigns";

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
  const kind = str(f, "kind") as CampaignKind;
  if (!(kind in CAMPAIGN_KINDS)) throw new AppError("Type de campagne invalide");
  const r = await createCampaign({ title: str(f, "title"), subject: str(f, "subject"), preheader: optStr(f, "preheader"), intro: optStr(f, "intro"), kind, sinceDays: Math.min(90, Math.max(1, Number(str(f, "sinceDays")) || 14)), categorySlugs: f.getAll("categorySlugs").map(String).filter(Boolean) }, user.id);
  return { message: `Campagne créée (brouillon) avec ${r.products.length} produit(s). Aucun e-mail envoyé.`, revalidate: P(r.campaign.id) };
});

export const updateCampaignAction = adminAction("promotion:write", async (user, f) => {
  const id = str(f, "id");
  await updateCampaign(id, { subject: str(f, "subject"), preheader: optStr(f, "preheader"), intro: optStr(f, "intro"), productIds: f.getAll("productIds").map(String) }, user.id);
  return { message: "Campagne mise à jour (à approuver de nouveau)", revalidate: P(id) };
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
