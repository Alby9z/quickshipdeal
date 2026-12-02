import { esc } from "@/modules/emails/templates";
import { formatEuros } from "@/lib/money";
import type { ProductCardData } from "@/modules/catalog/repository";

const C = { night: "#0B1B3F", orange: "#FF7A1A", electric: "#1F6BFF", text: "#1B2434", muted: "#5B6B82", bg: "#F3F6FB" };

export type CampaignContent = { subject: string; preheader?: string | null; intro?: string | null };
export type RenderContext = {
  siteUrl: string;
  business: { tradeName: string; legalName: string; contactAddress: string; siret: string };
  /** Liens personnels de l'abonné (désinscription en un clic, préférences). */
  unsubscribeUrl: string;
  preferencesUrl: string;
};

/**
 * E-mail de campagne : prix réels (prix barré = référence des 30 derniers jours),
 * mentions de l'expéditeur, lien de désinscription et de préférences dans chaque envoi.
 */
export function renderCampaignEmail(c: CampaignContent, products: ProductCardData[], ctx: RenderContext) {
  const utm = (path: string) => `${ctx.siteUrl}${path}${path.includes("?") ? "&" : "?"}utm_source=newsletter&utm_medium=email`;
  const cards = products.map((p) => {
    const img = p.image ? `<img src="${esc(p.image.url)}" alt="${esc(p.image.alt)}" width="260" style="display:block;width:100%;max-width:260px;height:auto;border-radius:12px;border:0" />` : "";
    const price = `<span style="font-size:18px;font-weight:800;color:${p.price.onSale ? C.orange : C.night}">${formatEuros(p.price.unitCents)}</span>` + (p.price.compareAtCents ? ` <span style="font-size:13px;color:${C.muted};text-decoration:line-through">${formatEuros(p.price.compareAtCents)}</span>` : "") + (p.price.discountPercent ? ` <span style="font-size:12px;font-weight:700;color:#fff;background:${C.orange};border-radius:999px;padding:2px 8px">−${p.price.discountPercent} %</span>` : "");
    return `<td class="col" width="50%" valign="top" style="padding:8px"><a href="${esc(utm(`/produit/${p.slug}`))}" style="text-decoration:none;color:${C.text}">${img}<p style="margin:10px 0 4px;font-size:14px;font-weight:600;line-height:1.35">${esc(p.name)}</p></a><p style="margin:0 0 10px">${price}</p><a href="${esc(utm(`/produit/${p.slug}`))}" style="display:inline-block;background:${C.night};color:#fff;text-decoration:none;font-size:13px;font-weight:700;border-radius:10px;padding:8px 14px">Découvrir</a></td>`;
  });
  const rows: string[] = [];
  for (let i = 0; i < cards.length; i += 2) rows.push(`<tr>${cards[i]}${cards[i + 1] ?? '<td class="col" width="50%"></td>'}</tr>`);
  const b = ctx.business;
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.subject)}</title>
<style>@media (max-width:520px){.col{display:block!important;width:100%!important}}</style></head>
<body style="margin:0;background:${C.bg};font-family:Arial,Helvetica,sans-serif;color:${C.text}">
<span style="display:none;max-height:0;overflow:hidden">${esc(c.preheader ?? "")}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:18px;overflow:hidden">
<tr><td style="background:${C.night};padding:20px 24px;color:#fff;font-size:20px;font-weight:800">Quick<span style="color:${C.orange}">Ship</span>Deals</td></tr>
<tr><td style="padding:24px 24px 8px"><h1 style="margin:0 0 8px;font-size:22px;color:${C.night}">${esc(c.subject)}</h1>${c.intro ? `<p style="margin:0;font-size:15px;line-height:1.5">${esc(c.intro).replace(/\n/g, "<br>")}</p>` : ""}</td></tr>
<tr><td style="padding:8px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join("")}</table></td></tr>
<tr><td align="center" style="padding:8px 24px 24px"><a href="${esc(utm("/boutique"))}" style="display:inline-block;background:${C.orange};color:#fff;text-decoration:none;font-weight:700;border-radius:12px;padding:12px 22px">Voir toute la boutique</a></td></tr>
<tr><td style="padding:16px 24px;background:${C.bg};font-size:11px;line-height:1.5;color:${C.muted}">
Prix TTC en euros, valables à la date d'envoi dans la limite des stocks disponibles. Prix barré : prix le plus bas pratiqué sur la boutique au cours des 30 jours précédant la réduction.<br>
Vous recevez cet e-mail car vous vous êtes inscrit(e) à la newsletter ${esc(b.tradeName)} et avez confirmé votre inscription.
<a href="${esc(ctx.preferencesUrl)}" style="color:${C.electric}">Gérer mes préférences</a> · <a href="${esc(ctx.unsubscribeUrl)}" style="color:${C.electric}">Se désinscrire en un clic</a><br>
${esc(b.legalName || b.tradeName)}${b.contactAddress ? ` · ${esc(b.contactAddress)}` : ""}${b.siret ? ` · SIRET ${esc(b.siret)}` : ""}
</td></tr></table></td></tr></table></body></html>`;
  return { subject: c.subject, html };
}
