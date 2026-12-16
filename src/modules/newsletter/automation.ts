import { db } from "@/lib/db";
import { audit } from "@/modules/audit/service";
import { getSetting } from "@/modules/settings/service";
import { createCampaign } from "@/modules/newsletter/campaigns";
import { NEWSLETTER_TEMPLATES } from "@/modules/newsletter/templates";
import { selectCampaignProducts, type CampaignKind } from "@/modules/newsletter/selection";

/**
 * Newsletters périodiques : la tâche de maintenance prépare un BROUILLON à partir des nouveautés,
 * promotions ou sélections du catalogue réel. Rien n'est approuvé ni envoyé automatiquement :
 * l'envoi reste soumis à la validation d'un administrateur ET à l'interrupteur d'envoi.
 */
const AUTO_ACTION = "newsletter.campaign_auto";
const KIND_OF: Record<string, CampaignKind> = { nouveautes: "new_published", promotions: "promotions", selection: "trending", saison: "trending" };

function parisNow(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday!) + 1;
  return { weekday, day: Number(parts.day), hour: Number(parts.hour), label: `${parts.day}/${parts.month}/${parts.year}` };
}

export async function prepareAutoCampaign(now = new Date()) {
  const { autoDraft } = await getSetting("newsletter");
  if (!autoDraft.enabled) return { status: "disabled" as const };
  const p = parisNow(now);
  if (p.weekday !== autoDraft.weekday || p.hour < autoDraft.hour) return { status: "not_due" as const };
  if (autoDraft.frequency === "mensuelle" && p.day > 7) return { status: "not_due" as const };
  // Une seule préparation par période (6 jours en hebdomadaire, 25 jours en mensuel).
  const sinceDays = autoDraft.frequency === "mensuelle" ? 25 : 6;
  const last = await db.auditLog.findFirst({ where: { action: AUTO_ACTION, createdAt: { gte: new Date(now.getTime() - sinceDays * 86_400_000) } } });
  if (last) return { status: "already_done" as const };

  const tpl = NEWSLETTER_TEMPLATES[autoDraft.template];
  const input = { title: `Automatique · ${tpl.label} · ${p.label}`, subject: tpl.subject, kind: KIND_OF[autoDraft.template] ?? ("new_published" as CampaignKind), sinceDays: autoDraft.frequency === "mensuelle" ? 31 : 7, categorySlugs: [] as string[], template: autoDraft.template };
  const { maxProducts } = await getSetting("newsletter");
  if (!(await selectCampaignProducts({ ...input, limit: maxProducts })).length) {
    // Rien de réel à présenter : aucune campagne vide n'est créée.
    await audit({ actorId: null, action: AUTO_ACTION, entityType: "NewsletterCampaign", entityId: null, changes: { result: "aucun produit", template: autoDraft.template } });
    return { status: "no_products" as const };
  }
  const { campaign, products } = await createCampaign(input, null);
  await audit({ actorId: null, action: AUTO_ACTION, entityType: "NewsletterCampaign", entityId: campaign.id, changes: { result: "brouillon", template: autoDraft.template, products: products.length } });
  return { status: "draft_created" as const, campaignId: campaign.id };
}
