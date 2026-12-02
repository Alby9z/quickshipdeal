import { db } from "@/lib/db";
import { formatEuros } from "@/lib/money";
import { AppError } from "@/lib/errors";

/**
 * Bandeau défilant : messages administrables, datés et cliquables.
 * « {seuil} » dans un message est remplacé par le seuil de livraison gratuite configuré (tarif France actif) :
 * le montant affiché suit toujours le réglage réel.
 */
export type TickerItem = { id: string; text: string; href: string | null; linkLabel: string | null; external: boolean };

/** Lien autorisé : chemin interne (« /promotions ») ou adresse https. */
export function safeBannerLink(url: string | null | undefined): string | null {
  const u = (url ?? "").trim();
  if (!u) return null;
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  if (/^https:\/\/[^\s]+$/i.test(u)) return u;
  throw new AppError("Lien invalide : utilisez un chemin interne (/promotions) ou une adresse https://");
}

export function isBannerLive(b: { isActive: boolean; startsAt: Date | null; endsAt: Date | null }, now = new Date()) {
  return b.isActive && (!b.startsAt || b.startsAt <= now) && (!b.endsAt || b.endsAt > now);
}

export async function freeShippingThresholdCents() {
  const rate = await db.shippingRate.findFirst({ where: { isActive: true, countries: { has: "FR" }, freeAboveCents: { not: null } }, orderBy: { freeAboveCents: "asc" }, select: { freeAboveCents: true } });
  return rate?.freeAboveCents ?? null;
}

export function renderBannerText(message: string, thresholdCents: number | null) {
  if (!message.includes("{seuil}")) return message;
  if (thresholdCents == null) return null; // pas de seuil configuré : message masqué plutôt qu'une promesse fausse
  return message.replaceAll("{seuil}", formatEuros(thresholdCents).replace(/,00\s?€/, " €"));
}

export async function activeTickerItems(now = new Date()): Promise<TickerItem[]> {
  const rows = await db.announcementBanner.findMany({
    where: { isActive: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    take: 8,
  });
  if (rows.length === 0) return [];
  const [threshold, products, categories] = await Promise.all([
    rows.some((r) => r.message.includes("{seuil}")) ? freeShippingThresholdCents() : Promise.resolve(null),
    db.product.findMany({ where: { id: { in: rows.map((r) => r.productId).filter((x): x is string => !!x) }, status: "PUBLISHED", deletedAt: null }, select: { id: true, slug: true } }),
    db.category.findMany({ where: { id: { in: rows.map((r) => r.categoryId).filter((x): x is string => !!x) }, isVisible: true }, select: { id: true, slug: true } }),
  ]);
  const items: TickerItem[] = [];
  for (const r of rows) {
    const text = renderBannerText(r.message, threshold);
    if (!text) continue;
    let href: string | null = null;
    try { href = safeBannerLink(r.linkUrl); } catch { href = null; }
    // Produit ou catégorie concernés : lien vers leur page si aucun lien n'est saisi ; dépubliés = bandeau masqué.
    if (!href && r.productId) { const p = products.find((x) => x.id === r.productId); if (!p) continue; href = `/produit/${p.slug}`; }
    if (!href && r.categoryId) { const c = categories.find((x) => x.id === r.categoryId); if (!c) continue; href = `/categorie/${c.slug}`; }
    items.push({ id: r.id, text, href, linkLabel: r.linkLabel, external: !!href && href.startsWith("https://") });
  }
  return items;
}
