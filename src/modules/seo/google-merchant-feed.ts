import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { productCardInclude, publicProductWhere, toCard } from "@/modules/catalog/repository";

/**
 * Flux produits Google Merchant Center (RSS 2.0, espace de noms g:), lu par Google pour les fiches
 * gratuites Google Shopping. Même règle que la boutique : uniquement les produits publiés, prix calculé
 * par effectivePrice (le prix du flux ne peut pas différer de la fiche), prix barré uniquement si une
 * réduction réelle est active. Jamais : prix d'achat, fournisseur, référence CJ, stock exact.
 */
export const merchantInclude = {
  ...productCardInclude,
  images: { orderBy: { position: "asc" }, take: 11 },
  primaryCategory: { select: { name: true, slug: true, parent: { select: { name: true } } } },
} satisfies Prisma.ProductInclude;

type Row = Prisma.ProductGetPayload<{ include: typeof merchantInclude }>;
export type FrShippingRate = { priceCents: number; freeAboveCents: number | null } | null;

const AVAILABILITY: Record<string, string> = { IN_STOCK: "in_stock", LOW_STOCK: "in_stock", ON_ORDER: "backorder", OUT_OF_STOCK: "out_of_stock", DISCONTINUED: "out_of_stock" };

const esc = (s: string) =>
  s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const money = (cents: number, currency: string) => `${(cents / 100).toFixed(2)} ${currency}`;

/** Texte brut depuis le Markdown des fiches (Google refuse le HTML/Markdown visible dans la description). */
export function plainText(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .replace(/(\*\*|__|\*|_|`)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cut(s: string, max: number) {
  if (s.length <= max) return s;
  const t = s.slice(0, max - 1);
  return `${t.slice(0, Math.max(t.lastIndexOf(" "), max - 40))}…`;
}

export type MerchantItem = { id: string; fields: [string, string][] };

/** Un produit → une entrée du flux, ou null s'il ne peut pas être proposé (pas d'image, prix nul). */
export function toMerchantItem(p: Row, shipping: FrShippingRate, base = siteUrl(), now = new Date()): MerchantItem | null {
  if (p.images.length === 0) return null;
  const card = toCard(p);
  const price = card.price;
  if (price.unitCents <= 0) return null;
  const description = cut(plainText(p.description?.trim() || p.shortDescription?.trim() || p.name), 5000);
  const f: [string, string][] = [
    ["g:id", p.id],
    ["g:title", cut(p.name, 150)],
    ["g:description", description],
    ["g:link", `${base}/produit/${encodeURIComponent(p.slug)}`],
    ["g:image_link", p.images[0]!.url],
    ...p.images.slice(1, 11).map((i): [string, string] => ["g:additional_image_link", i.url]),
    ["g:availability", AVAILABILITY[p.availability] ?? "in_stock"],
    ["g:condition", "new"],
  ];
  if (price.onSale && price.compareAtCents && price.compareAtCents > price.unitCents) {
    f.push(["g:price", money(price.compareAtCents, p.currency)], ["g:sale_price", money(price.unitCents, p.currency)]);
    const endsAt = card.offer?.endsAt;
    if (endsAt) f.push(["g:sale_price_effective_date", `${now.toISOString().slice(0, 19)}Z/${new Date(endsAt).toISOString().slice(0, 19)}Z`]);
  } else {
    f.push(["g:price", money(price.unitCents, p.currency)]);
  }
  if (p.brand?.trim()) f.push(["g:brand", p.brand.trim()]);
  else f.push(["g:identifier_exists", "no"]);
  const cat = p.primaryCategory;
  if (cat) f.push(["g:product_type", cat.parent ? `${cat.parent.name} > ${cat.name}` : cat.name]);
  if (shipping) {
    const free = shipping.freeAboveCents != null && price.unitCents >= shipping.freeAboveCents;
    f.push(["g:shipping", `<g:country>FR</g:country><g:service>Standard</g:service><g:price>${money(free ? 0 : shipping.priceCents, p.currency)}</g:price>`]);
  }
  if (p.weightGrams && p.weightGrams > 0) f.push(["g:shipping_weight", `${p.weightGrams} g`]);
  return { id: p.id, fields: f };
}

export function renderMerchantFeed(items: MerchantItem[], base = siteUrl()): string {
  const body = items
    .map((it) => `    <item>\n${it.fields.map(([k, v]) => `      <${k}>${k === "g:shipping" ? v : esc(v)}</${k}>`).join("\n")}\n    </item>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>QuickShipDeals</title>
    <link>${esc(base)}</link>
    <description>Catalogue QuickShipDeals pour Google Merchant Center</description>
${body}
  </channel>
</rss>
`;
}

export async function googleMerchantFeed() {
  const [rows, shipping] = await Promise.all([
    db.product.findMany({ where: publicProductWhere(), include: merchantInclude, orderBy: [{ updatedAt: "desc" }, { id: "asc" }] }),
    db.shippingRate.findFirst({ where: { isActive: true, countries: { has: "FR" } }, orderBy: [{ position: "asc" }, { priceCents: "asc" }], select: { priceCents: true, freeAboveCents: true } }),
  ]);
  const items = rows.map((r) => toMerchantItem(r, shipping)).filter((x): x is MerchantItem => x !== null);
  return { xml: renderMerchantFeed(items), total: rows.length, included: items.length };
}
