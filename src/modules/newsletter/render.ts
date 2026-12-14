import { esc } from "@/modules/emails/templates";
import { formatEuros } from "@/lib/money";
import type { ProductCardData } from "@/modules/catalog/repository";
import type { OfferLine, ShippingOffer } from "./offers";
import { templateOf, type SectionKey } from "./templates";

/**
 * Gabarit e-mail QuickShipDeals (newsletter).
 * - Mise en page en tableaux, styles en ligne, largeur 600 px : Gmail, Outlook (Windows/Mac/web), Apple Mail.
 * - Une seule règle @media (empilement des colonnes sous 600 px) : sans elle, l'e-mail reste lisible.
 * - Boutons « à l'épreuve des balles » (cellule colorée + lien), images avec largeur, hauteur auto et texte alternatif.
 * - Version texte générée avec le même contenu.
 * Contenu exclusivement réel : prix lus dans le catalogue, offres actives, livraison issue des tarifs.
 */
const C = { night: "#0B1B3F", night2: "#132A5C", orange: "#FF7A1A", orangeSoft: "#FFF0E4", electric: "#1F6BFF", electricSoft: "#F1F6FF", text: "#1B2434", muted: "#5B6B82", line: "#E3E8F0", bg: "#F5F7FB", white: "#FFFFFF" };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type CampaignContent = {
  id?: string;
  subject: string;
  preheader?: string | null;
  intro?: string | null;
  template?: string | null;
  heroTitle?: string | null;
  heroText?: string | null;
  heroCtaLabel?: string | null;
  productsTitle?: string | null;
  selectionTitle?: string | null;
  closingTitle?: string | null;
  closingText?: string | null;
};

export type BusinessInfo = {
  tradeName: string;
  legalName: string;
  contactAddress: string;
  registeredAddress?: string;
  siret: string;
  vatNumber?: string;
  email?: string;
  phone?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  pinterestUrl?: string;
  youtubeUrl?: string;
};

export type RenderContext = {
  siteUrl: string;
  business: BusinessInfo;
  /** Liens personnels de l'abonné (désinscription en un clic, préférences). */
  unsubscribeUrl: string;
  preferencesUrl: string;
};

export type RenderBlocks = {
  hero?: { url: string; alt: string; href?: string | null } | null;
  selection?: ProductCardData[];
  categories?: { name: string; slug: string }[];
  offers?: OfferLine[];
  shipping?: ShippingOffer;
  returnWindowDays?: number | null;
};

const SOCIALS: [keyof BusinessInfo, string][] = [["facebookUrl", "Facebook"], ["instagramUrl", "Instagram"], ["tiktokUrl", "TikTok"], ["pinterestUrl", "Pinterest"], ["youtubeUrl", "YouTube"]];
const safeHttps = (u: string | undefined) => {
  if (!u) return null;
  try {
    const x = new URL(u);
    return x.protocol === "https:" ? x.toString() : null;
  } catch {
    return null;
  }
};
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const nl2br = (s: string) => esc(s).replace(/\n/g, "<br>");

function button(href: string, label: string, opts: { bg?: string; color?: string; size?: "lg" | "sm" } = {}) {
  const bg = opts.bg ?? C.orange;
  const pad = opts.size === "sm" ? "10px 18px" : "15px 30px";
  const fs = opts.size === "sm" ? 14 : 16;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td align="center" bgcolor="${bg}" style="background:${bg};border-radius:10px;mso-padding-alt:${pad}"><a href="${esc(href)}" target="_blank" style="display:inline-block;padding:${pad};font-family:${FONT};font-size:${fs}px;font-weight:700;line-height:1.2;color:${opts.color ?? C.white};text-decoration:none;border-radius:10px">${esc(label)}</a></td></tr></table>`;
}

function sectionTitle(title: string, eyebrow?: string) {
  return `<tr><td class="px" style="padding:36px 32px 6px;font-family:${FONT}">${eyebrow ? `<p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.orange}">${esc(eyebrow)}</p>` : ""}<h2 style="margin:0;font-size:22px;line-height:1.3;font-weight:800;color:${C.night}">${esc(title)}</h2></td></tr>`;
}

function priceHtml(p: ProductCardData, size = 18) {
  const main = `<span style="font-size:${size}px;font-weight:800;color:${p.price.onSale ? C.orange : C.night}">${formatEuros(p.price.unitCents)}</span>`;
  const was = p.price.compareAtCents ? ` <span style="font-size:13px;color:${C.muted};text-decoration:line-through">${formatEuros(p.price.compareAtCents)}</span>` : "";
  const pct = p.price.discountPercent ? ` <span style="display:inline-block;font-size:12px;font-weight:700;color:${C.white};background:${C.orange};border-radius:999px;padding:2px 8px;vertical-align:2px">−${p.price.discountPercent} %</span>` : "";
  return main + was + pct;
}

function productGrid(products: ProductCardData[], link: (path: string) => string) {
  const cell = (p: ProductCardData) => {
    const href = link(`/produit/${p.slug}`);
    const img = p.image
      ? `<a href="${esc(href)}" target="_blank" style="text-decoration:none"><img src="${esc(p.image.url)}" alt="${esc(p.image.alt || p.name)}" width="252" class="pimg" style="display:block;width:100%;max-width:252px;height:auto;border:0;border-radius:10px;background:${C.bg}"></a>`
      : "";
    const cat = p.category ? `<p style="margin:12px 0 4px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.muted}">${esc(p.category.name)}</p>` : `<p style="margin:12px 0 4px"></p>`;
    return `<td class="col" width="50%" valign="top" style="padding:8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${C.line};border-radius:14px;background:${C.white}"><tr><td style="padding:12px;font-family:${FONT}">${img}${cat}<a href="${esc(href)}" target="_blank" style="text-decoration:none;color:${C.text}"><p style="margin:0 0 8px;font-size:15px;font-weight:600;line-height:1.4;color:${C.text}">${esc(clip(p.name, 80))}</p></a><p style="margin:0 0 14px;line-height:1.4">${priceHtml(p)}</p>${button(href, "Découvrir le produit", { bg: C.night, size: "sm" })}</td></tr></table></td>`;
  };
  const rows: string[] = [];
  for (let i = 0; i < products.length; i += 2) rows.push(`<tr>${cell(products[i]!)}${products[i + 1] ? cell(products[i + 1]!) : '<td class="col" width="50%" style="padding:8px"></td>'}</tr>`);
  return `<tr><td class="pxs" style="padding:10px 24px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join("")}</table></td></tr>`;
}

function selectionList(products: ProductCardData[], link: (path: string) => string) {
  const rows = products.map((p) => {
    const href = link(`/produit/${p.slug}`);
    const img = p.image ? `<a href="${esc(href)}" target="_blank"><img src="${esc(p.image.url)}" alt="${esc(p.image.alt || p.name)}" width="120" style="display:block;width:120px;max-width:120px;height:auto;border:0;border-radius:10px"></a>` : "";
    return `<tr><td style="padding:8px 0;border-bottom:1px solid ${C.line}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="132" valign="top" style="padding:4px 12px 4px 0">${img}</td><td valign="middle" style="font-family:${FONT}">${p.category ? `<p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.muted}">${esc(p.category.name)}</p>` : ""}<a href="${esc(href)}" target="_blank" style="text-decoration:none"><p style="margin:0 0 6px;font-size:15px;font-weight:600;line-height:1.4;color:${C.text}">${esc(clip(p.name, 90))}</p></a><p style="margin:0 0 8px;line-height:1.4">${priceHtml(p, 16)}</p><a href="${esc(href)}" target="_blank" style="font-size:14px;font-weight:700;color:${C.electric};text-decoration:none">Découvrir le produit&nbsp;→</a></td></tr></table></td></tr>`;
  });
  return `<tr><td class="px" style="padding:8px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join("")}</table></td></tr>`;
}

function categoryChips(categories: { name: string; slug: string }[], link: (path: string) => string) {
  const chips = categories.map((c) => `<a href="${esc(link(`/categorie/${c.slug}`))}" target="_blank" style="display:inline-block;margin:0 6px 8px 0;padding:9px 14px;border:1px solid ${C.line};border-radius:999px;background:${C.electricSoft};font-family:${FONT};font-size:13px;font-weight:600;color:${C.night};text-decoration:none">${esc(c.name)}</a>`);
  return `<tr><td class="px" style="padding:14px 32px 0">${chips.join("")}</td></tr>`;
}

/** Livraison générale. Si un code « livraison offerte » plus avantageux est mis en avant, on précise « sans code ». */
function shippingText(s: ShippingOffer, offers: OfferLine[] = []) {
  if (!s) return null;
  const codeBetter = s.freeAboveCents != null && offers.some((o) => o.kind === "coupon" && o.type === "FREE_SHIPPING" && (o.minSubtotalCents ?? 0) < s.freeAboveCents!);
  if (s.freeAboveCents != null) return { title: `${codeBetter ? "Sans code : l" : "L"}ivraison offerte dès ${formatEuros(s.freeAboveCents)} d'achat`, detail: `Livraison en France : ${formatEuros(s.priceCents)} en dessous de ce montant.` };
  return { title: `Livraison en France : ${formatEuros(s.priceCents)}`, detail: "Frais de livraison affichés au panier avant paiement." };
}

const COUPON_TERMS = "Un code par commande, valable une fois par client. Il peut ne pas s'appliquer aux articles déjà proposés à leur prix le plus juste : le panier l'indique avant paiement.";

function offersBlock(offers: OfferLine[], shipping: ShippingOffer, link: (path: string) => string) {
  const ship = shippingText(shipping, offers);
  const cards = offers.map((o) => `<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.orangeSoft};border-radius:12px;border-left:4px solid ${C.orange}"><tr><td style="padding:16px 18px;font-family:${FONT}"><p style="margin:0 0 4px;font-size:16px;font-weight:800;color:${C.night}">${esc(o.title)}</p><p style="margin:0;font-size:14px;line-height:1.5;color:${C.text}">${esc(o.detail)}</p>${o.code ? `<p style="margin:12px 0 0"><span style="display:inline-block;padding:8px 14px;border:2px dashed ${C.orange};border-radius:8px;background:${C.white};font-family:'Courier New',Courier,monospace;font-size:16px;font-weight:700;letter-spacing:2px;color:${C.night}">${esc(o.code)}</span></p>` : `<p style="margin:10px 0 0"><a href="${esc(link(o.href))}" target="_blank" style="font-size:14px;font-weight:700;color:${C.electric};text-decoration:none">Voir les produits concernés&nbsp;→</a></p>`}</td></tr></table></td></tr>`);
  if (offers.some((o) => o.code)) cards.push(`<tr><td style="padding:0 0 12px;font-family:${FONT};font-size:12px;line-height:1.5;color:${C.muted}">${esc(COUPON_TERMS)}</td></tr>`);
  if (ship) cards.push(`<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.electricSoft};border-radius:12px;border-left:4px solid ${C.electric}"><tr><td style="padding:16px 18px;font-family:${FONT}"><p style="margin:0 0 4px;font-size:16px;font-weight:800;color:${C.night}">${esc(ship.title)}</p><p style="margin:0;font-size:14px;line-height:1.5;color:${C.text}">${esc(ship.detail)}</p></td></tr></table></td></tr>`);
  return `<tr><td class="px" style="padding:14px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${cards.join("")}</table></td></tr>`;
}

/**
 * E-mail de campagne complet (HTML + texte). Les blocs vides (aucun produit, aucune offre active) sont omis.
 * Le prix barré est le prix de référence des 30 derniers jours (règle de l'annonce de réduction).
 */
export function renderCampaignEmail(c: CampaignContent, products: ProductCardData[], ctx: RenderContext, blocks: RenderBlocks = {}) {
  const tpl = templateOf(c.template);
  const campaignTag = c.id ? `&utm_campaign=${encodeURIComponent(c.id)}` : "";
  const link = (path: string) => `${ctx.siteUrl}${path}${path.includes("?") ? "&" : "?"}utm_source=newsletter&utm_medium=email${campaignTag}`;
  const b = ctx.business;
  const brand = b.tradeName || "QuickShipDeals";
  const heroTitle = c.heroTitle?.trim() || c.subject;
  const heroText = c.heroText?.trim() || c.intro?.trim() || "";
  const heroCta = c.heroCtaLabel?.trim() || "Découvrir la boutique";
  const selection = blocks.selection ?? [];
  const categories = blocks.categories ?? [];
  const offers = blocks.offers ?? [];
  const shipping = blocks.shipping ?? null;
  const ship = shippingText(shipping, offers);
  const logo = `${ctx.siteUrl}/logo.png`;

  const sections: Record<SectionKey, string> = {
    products: products.length ? sectionTitle(c.productsTitle?.trim() || tpl.productsTitle, "Nouveautés et arrivages") + productGrid(products, link) : "",
    selection: selection.length || categories.length ? sectionTitle(c.selectionTitle?.trim() || tpl.selectionTitle, "Sélection du moment") + (categories.length ? categoryChips(categories, link) : "") + (selection.length ? selectionList(selection, link) : "") : "",
    offers: offers.length || ship ? sectionTitle("Offres et avantages", "En ce moment") + offersBlock(offers, shipping, link) : "",
  };

  const hero = blocks.hero
    ? `<tr><td style="padding:0"><a href="${esc(link(blocks.hero.href ?? "/boutique"))}" target="_blank"><img src="${esc(blocks.hero.url)}" alt="${esc(blocks.hero.alt)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0"></a></td></tr>`
    : "";
  const trust = [ship ? ship.title : null, "Paiement sécurisé", "Suivi de livraison", blocks.returnWindowDays ? `Retours sous ${blocks.returnWindowDays} jours` : null].filter(Boolean) as string[];
  const socials = SOCIALS.map(([k, label]) => [safeHttps(b[k] as string | undefined), label] as const).filter(([u]) => u);
  const contact = [b.email ? `<a href="mailto:${esc(b.email)}" style="color:${C.night};text-decoration:none">${esc(b.email)}</a>` : null, b.phone ? esc(b.phone) : null].filter(Boolean).join(" · ");
  const legal = [b.legalName || brand, b.registeredAddress || b.contactAddress, b.siret ? `SIRET ${b.siret}` : null, b.vatNumber ? `TVA ${b.vatNumber}` : null].filter(Boolean).map((x) => esc(x)).join(" · ");
  const legalLinks = ([["/cgv", "CGV"], ["/mentions-legales", "Mentions légales"], ["/confidentialite", "Confidentialité"], ["/livraison", "Livraison"], ["/retours", "Retours"]] as const)
    .map(([p, l]) => `<a href="${esc(`${ctx.siteUrl}${p}`)}" target="_blank" style="color:${C.muted};text-decoration:underline">${l}</a>`)
    .join(" &nbsp;·&nbsp; ");

  const html = `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(c.subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>table,td,p,a,h1,h2{font-family:Arial,Helvetica,sans-serif!important}</style><![endif]-->
<style>
body{margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table{border-collapse:collapse;mso-table-lspace:0;mso-table-rspace:0}
img{-ms-interpolation-mode:bicubic}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
@media screen and (max-width:600px){
.wrap{width:100%!important}
.col{display:block!important;width:100%!important;box-sizing:border-box}
.px{padding-left:20px!important;padding-right:20px!important}
.pxs{padding-left:12px!important;padding-right:12px!important}
.h1{font-size:26px!important}
.hide-sm{display:none!important}
.pimg{max-width:100%!important}
}
</style>
</head>
<body style="margin:0;padding:0;background:${C.bg};word-spacing:normal">
<div style="display:none;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.bg}">${esc(c.preheader ?? "")}${"&#8199;&#65279;&#847; ".repeat(40)}</div>
<div role="article" aria-roledescription="email" aria-label="${esc(c.subject)}" lang="fr" style="background:${C.bg}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.bg}"><tr><td align="center" style="padding:24px 10px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:${C.white};border-radius:18px;overflow:hidden">
<tr><td style="background:${C.night};padding:18px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle" style="font-family:${FONT}"><a href="${esc(link("/"))}" target="_blank" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle" style="padding-right:12px"><img src="${esc(logo)}" alt="" width="44" height="44" style="display:block;width:44px;height:44px;border:0;border-radius:10px;background:${C.white}"></td><td valign="middle"><span style="font-family:${FONT};font-size:22px;font-weight:800;letter-spacing:-0.3px;color:${C.white}">Quick<span style="color:${C.orange}">Ship</span>Deals</span><br><span style="font-family:${FONT};font-size:12px;color:#C3D7FF">Boutique en ligne · Paiement sécurisé · Suivi de livraison</span></td></tr></table></a></td>
<td class="hide-sm" align="right" valign="middle" style="font-family:${FONT}"><a href="${esc(link("/boutique"))}" target="_blank" style="font-size:14px;font-weight:700;color:${C.white};text-decoration:none;border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:8px 14px">La boutique&nbsp;→</a></td>
</tr></table></td></tr>
${hero}
<tr><td class="px" style="padding:32px 32px 8px;font-family:${FONT}">
<h1 class="h1" style="margin:0 0 12px;font-size:30px;line-height:1.2;font-weight:800;letter-spacing:-0.5px;color:${C.night}">${esc(heroTitle)}</h1>
${heroText ? `<p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:${C.text}">${nl2br(heroText)}</p>` : ""}
${button(link(tpl.kind === "promotions" && /promo/i.test(heroCta) ? "/promotions" : "/boutique"), heroCta)}
</td></tr>
${tpl.order.map((k) => sections[k]).join("\n")}
<tr><td class="px" style="padding:36px 32px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.night};border-radius:16px"><tr><td align="center" style="padding:30px 24px;font-family:${FONT}">
<h2 style="margin:0 0 8px;font-size:22px;line-height:1.3;font-weight:800;color:${C.white}">${esc(c.closingTitle?.trim() || tpl.closingTitle)}</h2>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#C3D7FF">${nl2br(c.closingText?.trim() || tpl.closingText)}</p>
${`<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td>${button(link("/nouveautes"), "Voir les nouveautés")}</td></tr></table>`}
</td></tr></table></td></tr>
<tr><td class="px" style="padding:20px 32px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="font-family:${FONT};font-size:13px;line-height:1.8;color:${C.muted}">${trust.map((t) => `<span style="white-space:nowrap">✓ ${esc(t)}</span>`).join(" &nbsp;&nbsp; ")}</td></tr></table></td></tr>
<tr><td style="padding:24px 32px 28px;background:${C.bg};border-top:1px solid ${C.line};font-family:${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">
<img src="${esc(logo)}" alt="${esc(brand)}" width="40" height="40" style="display:block;margin:0 auto 8px;width:40px;height:40px;border:0;border-radius:10px;background:${C.white}">
<p style="margin:0 0 4px;font-size:15px;font-weight:800;color:${C.night}">Quick<span style="color:${C.orange}">Ship</span>Deals</p>
${contact ? `<p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:${C.muted}">${contact}</p>` : ""}
${socials.length ? `<p style="margin:0 0 10px;font-size:13px;line-height:1.6">${socials.map(([u, l]) => `<a href="${esc(u!)}" target="_blank" style="color:${C.electric};font-weight:600;text-decoration:none">${l}</a>`).join(" &nbsp;·&nbsp; ")}</p>` : ""}
<p style="margin:0 0 14px;font-size:12px;line-height:1.8">${legalLinks}</p>
<p style="margin:0 0 10px;font-size:11px;line-height:1.6;color:${C.muted}">Prix TTC en euros, valables à la date d'envoi dans la limite des stocks disponibles. Prix barré : prix le plus bas pratiqué sur la boutique au cours des 30 jours précédant la réduction.</p>
<p style="margin:0 0 10px;font-size:11px;line-height:1.6;color:${C.muted}">Vous recevez cet e-mail car vous vous êtes inscrit(e) à la newsletter ${esc(brand)} et avez confirmé votre inscription.<br><a href="${esc(ctx.preferencesUrl)}" target="_blank" style="color:${C.electric};text-decoration:underline">Gérer mes préférences</a> &nbsp;·&nbsp; <a href="${esc(ctx.unsubscribeUrl)}" target="_blank" style="color:${C.electric};text-decoration:underline">Se désinscrire en un clic</a></p>
${legal ? `<p style="margin:0;font-size:11px;line-height:1.6;color:${C.muted}">${legal}</p>` : ""}
</td></tr></table>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</div>
</body>
</html>`;

  return { subject: c.subject, html, text: renderText(c, products, ctx, { ...blocks, heroTitle, heroText, heroCta, tplOrder: tpl.order, productsTitle: c.productsTitle?.trim() || tpl.productsTitle, selectionTitle: c.selectionTitle?.trim() || tpl.selectionTitle, closingTitle: c.closingTitle?.trim() || tpl.closingTitle, closingText: c.closingText?.trim() || tpl.closingText, link }) };
}

function renderText(
  c: CampaignContent,
  products: ProductCardData[],
  ctx: RenderContext,
  x: RenderBlocks & { heroTitle: string; heroText: string; heroCta: string; tplOrder: SectionKey[]; productsTitle: string; selectionTitle: string; closingTitle: string; closingText: string; link: (p: string) => string },
) {
  const b = ctx.business;
  const price = (p: ProductCardData) => `${formatEuros(p.price.unitCents)}${p.price.compareAtCents ? ` (au lieu de ${formatEuros(p.price.compareAtCents)}${p.price.discountPercent ? `, −${p.price.discountPercent} %` : ""})` : ""}`;
  const item = (p: ProductCardData) => `- ${p.name} : ${price(p)}\n  ${x.link(`/produit/${p.slug}`)}`;
  const ship = shippingText(x.shipping ?? null, x.offers ?? []);
  const parts: Record<SectionKey, string> = {
    products: products.length ? `${x.productsTitle.toUpperCase()}\n\n${products.map(item).join("\n\n")}` : "",
    selection:
      (x.selection?.length || x.categories?.length)
        ? `${x.selectionTitle.toUpperCase()}\n\n${(x.categories ?? []).map((cat) => `- ${cat.name} : ${x.link(`/categorie/${cat.slug}`)}`).join("\n")}${x.categories?.length && x.selection?.length ? "\n\n" : ""}${(x.selection ?? []).map(item).join("\n\n")}`
        : "",
    offers: (x.offers?.length || ship) ? `OFFRES ET AVANTAGES\n\n${[...(x.offers ?? []).map((o) => `- ${o.title} : ${o.detail}${o.code ? ` (code ${o.code})` : ""}`), ...((x.offers ?? []).some((o) => o.code) ? [COUPON_TERMS] : []), ...(ship ? [`- ${ship.title}. ${ship.detail}`] : [])].join("\n")}` : "",
  };
  const legal = [b.legalName || b.tradeName, b.registeredAddress || b.contactAddress, b.siret ? `SIRET ${b.siret}` : null, b.vatNumber ? `TVA ${b.vatNumber}` : null].filter(Boolean).join(" · ");
  return [
    `QuickShipDeals — ${c.preheader ?? ""}`.trim(),
    "",
    x.heroTitle,
    x.heroText,
    `${x.heroCta} : ${x.link("/boutique")}`,
    "",
    ...x.tplOrder.map((k) => parts[k]).filter(Boolean).flatMap((s) => [s, ""]),
    x.closingTitle,
    x.closingText,
    `Voir les nouveautés : ${x.link("/nouveautes")}`,
    "",
    "—",
    [b.email, b.phone].filter(Boolean).join(" · "),
    `CGV : ${ctx.siteUrl}/cgv · Mentions légales : ${ctx.siteUrl}/mentions-legales · Confidentialité : ${ctx.siteUrl}/confidentialite`,
    "Prix TTC en euros, valables à la date d'envoi dans la limite des stocks disponibles. Prix barré : prix le plus bas pratiqué au cours des 30 jours précédant la réduction.",
    `Vous recevez cet e-mail car vous vous êtes inscrit(e) à la newsletter ${b.tradeName} et avez confirmé votre inscription.`,
    `Gérer mes préférences : ${ctx.preferencesUrl}`,
    `Se désinscrire : ${ctx.unsubscribeUrl}`,
    legal,
  ]
    .filter((l) => l !== undefined)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
