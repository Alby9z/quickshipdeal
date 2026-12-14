import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { listProducts, productCardInclude, publicProductWhere, toCard, type ProductCardData } from "@/modules/catalog/repository";
import { bestsellerRanking } from "@/modules/catalog/bestsellers";

/**
 * Sélection des produits d'une campagne à partir du catalogue (alimenté par CJ).
 * Un import CJ ne déclenche jamais d'e-mail : la sélection est préparée à la demande, puis relue et validée.
 * Seuls des produits promouvables sont retenus : publiés, avec photo, disponibles (ni épuisés, ni arrêtés).
 */
export const CAMPAIGN_KINDS = {
  new_published: "Nouveaux produits publiés",
  new_imported: "Nouveaux produits importés (publiés uniquement)",
  promotions: "Promotions en cours",
  category: "Nouveautés par catégorie",
  trending: "Sélection tendance",
  custom: "Sélection manuelle",
} as const;
export type CampaignKind = keyof typeof CAMPAIGN_KINDS;

export const CAMPAIGN_STATUS = {
  draft: { label: "brouillon", tone: "neutral" },
  scheduled: { label: "programmée (à approuver)", tone: "electric" },
  approved: { label: "approuvée", tone: "green" },
  sending: { label: "envoi en cours", tone: "orange" },
  sent: { label: "envoyée", tone: "night" },
  cancelled: { label: "annulée", tone: "red" },
} as const;


export const promotableWhere = (): Prisma.ProductWhereInput => ({
  AND: [publicProductWhere(), { availability: { in: ["IN_STOCK", "LOW_STOCK", "ON_ORDER"] } }, { priceCents: { gt: 0 } }, { images: { some: {} } }],
});

async function categoryIds(slugs: string[]) {
  if (!slugs.length) return null;
  const cats = await db.category.findMany({ where: { slug: { in: slugs } }, select: { id: true, children: { select: { id: true } } } });
  return cats.flatMap((c) => [c.id, ...c.children.map((x) => x.id)]);
}

export async function selectCampaignProducts(opts: { kind: CampaignKind; sinceDays?: number; categorySlugs?: string[]; limit?: number; productIds?: string[]; now?: Date }): Promise<ProductCardData[]> {
  const now = opts.now ?? new Date();
  const limit = Math.min(24, Math.max(1, opts.limit ?? 8));
  const since = new Date(now.getTime() - (opts.sinceDays ?? 14) * 86_400_000);
  const cats = await categoryIds(opts.categorySlugs ?? []);
  const and: Prisma.ProductWhereInput[] = [promotableWhere()];
  if (cats) and.push({ OR: [{ primaryCategoryId: { in: cats } }, { categories: { some: { categoryId: { in: cats } } } }] });
  const find = async (where: Prisma.ProductWhereInput, orderBy: Prisma.ProductOrderByWithRelationInput[]) =>
    (await db.product.findMany({ where: { AND: [...and, where] }, include: productCardInclude, orderBy, take: limit })).map(toCard);

  switch (opts.kind) {
    case "new_published":
    case "category":
      return find({ publishedAt: { gte: since } }, [{ publishedAt: "desc" }, { id: "asc" }]);
    case "new_imported":
      // Importé récemment (date d'ajout) ET publié : un produit en brouillon n'est jamais promu.
      return find({ createdAt: { gte: since } }, [{ createdAt: "desc" }, { id: "asc" }]);
    case "promotions": {
      const r = await listProducts({ onSale: true, perPage: 48, ...(opts.categorySlugs?.length === 1 ? { category: opts.categorySlugs[0] } : {}) });
      const ok = new Set((await db.product.findMany({ where: { AND: [...and, { id: { in: r.items.map((p) => p.id) } }] }, select: { id: true } })).map((x) => x.id));
      return r.items.filter((p) => p.price.onSale && ok.has(p.id)).slice(0, limit);
    }
    case "trending": {
      // Tendance = meilleures ventes payées des 30 derniers jours ; sans ventes suffisantes, la sélection de l'équipe.
      const ranking = await bestsellerRanking({ days: 30 });
      if (ranking.enough) {
        const ids = ranking.entries.map((e) => e.productId);
        const rows = await find({ id: { in: ids } }, []);
        return rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      }
      return find({ isFeatured: true }, [{ publishedAt: "desc" }, { id: "asc" }]);
    }
    case "custom":
      return revalidateSelection(opts.productIds ?? []);
  }
}

/** Revérifie une sélection figée : retire les produits dépubliés, supprimés ou épuisés, en gardant l'ordre. */
export async function revalidateSelection(productIds: string[]): Promise<ProductCardData[]> {
  if (!productIds.length) return [];
  const rows = await db.product.findMany({ where: { AND: [promotableWhere(), { id: { in: productIds } }] }, include: productCardInclude });
  return productIds.map((id) => rows.find((r) => r.id === id)).filter((r): r is NonNullable<typeof r> => !!r).map(toCard);
}

/** Recherche dans le catalogue pour l'administration : uniquement des produits promouvables (publiés, disponibles, avec photo). */
export async function searchPromotableProducts(opts: { q?: string; categorySlug?: string; onSale?: boolean; limit?: number }): Promise<ProductCardData[]> {
  const and: Prisma.ProductWhereInput[] = [promotableWhere()];
  const q = opts.q?.trim();
  if (q) and.push({ OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] });
  const cats = await categoryIds(opts.categorySlug ? [opts.categorySlug] : []);
  if (cats) and.push({ OR: [{ primaryCategoryId: { in: cats } }, { categories: { some: { categoryId: { in: cats } } } }] });
  const rows = await db.product.findMany({ where: { AND: and }, include: productCardInclude, orderBy: [{ publishedAt: "desc" }, { id: "asc" }], take: Math.min(60, opts.limit ?? 24) });
  const cards = rows.map(toCard);
  return opts.onSale ? cards.filter((c) => c.price.onSale) : cards;
}
