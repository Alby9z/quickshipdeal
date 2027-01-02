import type { Prisma, AvailabilityStatus } from "@prisma/client";
import { cache } from "react";
import { db } from "@/lib/db";
import { featuredPromotionIds } from "@/modules/promotions/service";
import { effectivePrice, isPromotionLive, promoInputs, type EffectivePrice } from "@/modules/pricing/pricing";
import { bestsellerRanking } from "./bestsellers";

const now = () => new Date();

/** Un produit n'est visible publiquement que publié, non supprimé, et dont la date de publication est passée. */
export const publicProductWhere = (): Prisma.ProductWhereInput => ({
  status: "PUBLISHED",
  deletedAt: null,
  OR: [{ publishedAt: null }, { publishedAt: { lte: now() } }],
});

/** Catégorie visible contenant au moins un produit publié (directement ou par rattachement). */
export const filledCategoryWhere = (): Prisma.CategoryWhereInput => ({
  isVisible: true,
  OR: [{ primaryProducts: { some: publicProductWhere() } }, { products: { some: { product: publicProductWhere() } } }],
});

export const productCardInclude = {
  images: { orderBy: { position: "asc" }, take: 1 },
  primaryCategory: { select: { name: true, slug: true } },
  promotions: { include: { promotion: true } },
  _count: { select: { variants: true } },
} satisfies Prisma.ProductInclude;

type CardRow = Prisma.ProductGetPayload<{ include: typeof productCardInclude }>;

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  sku: string;
  category: { name: string; slug: string } | null;
  image: { url: string; alt: string } | null;
  price: EffectivePrice;
  availability: AvailabilityStatus;
  ratingAverage: number | null;
  ratingCount: number;
  isNew: boolean;
  /** Le produit a des variantes : le choix se fait sur la fiche produit. */
  hasVariants: boolean;
  /** Offre en cours : libellé du badge et date de fin (si connue). */
  offer: { label: string; endsAt: Date | null } | null;
};

export function toCard(p: CardRow): ProductCardData {
  const img = p.images[0];
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    sku: p.sku,
    category: p.primaryCategory,
    // Texte alternatif en français : le nom du produit (les textes importés de CJ sont souvent en anglais).
    image: img ? { url: img.url, alt: p.name } : null,
    price: effectivePrice({ ...p, promotions: promoInputs(p.promotions) }),
    availability: p.availability,
    ratingAverage: p.ratingCount > 0 ? p.ratingAverage : null,
    ratingCount: p.ratingCount,
    isNew: p.publishedAt ? Date.now() - p.publishedAt.getTime() < 30 * 24 * 3600 * 1000 : false,
    hasVariants: p._count.variants > 0,
    offer: offerOf(p),
  };
}

function offerOf(p: CardRow): ProductCardData["offer"] {
  const now = new Date();
  const live = p.promotions.filter((x) => isPromotionLive(x.promotion, now) && x.variantIds.length === 0).map((x) => x.promotion);
  if (live.length) {
    const first = [...live].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || (a.endsAt?.getTime() ?? Infinity) - (b.endsAt?.getTime() ?? Infinity))[0]!;
    return { label: first.badgeLabel ?? "Promo", endsAt: first.endsAt };
  }
  const saleLive = p.salePriceCents != null && (!p.saleStartsAt || p.saleStartsAt <= now) && (!p.saleEndsAt || p.saleEndsAt > now);
  return saleLive ? { label: "Promo", endsAt: p.saleEndsAt } : null;
}

export type CatalogQuery = {
  q?: string;
  category?: string;
  minPrice?: number; // centimes
  maxPrice?: number;
  available?: boolean;
  onSale?: boolean;
  featured?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "popular" | "relevance" | "ranking";
  page?: number;
  perPage?: number;
  /** Restreint aux produits publiés depuis cette date (page Nouveautés). */
  publishedSince?: Date;
  /** Restreint à ces produits ; avec sort « ranking », l'ordre de la liste est conservé (meilleures ventes). */
  ids?: string[];
};

/** Découpe une recherche en mots (2 caractères min.), chacun devant apparaître dans un champ du produit. */
export function searchTerms(q: string) {
  return [...new Set(q.trim().slice(0, 100).toLowerCase().split(/[\s,;'’]+/).filter((w) => w.length >= 2))].slice(0, 6);
}

export async function listProducts(query: CatalogQuery) {
  const perPage = Math.min(48, Math.max(1, query.perPage ?? 24));
  const page = Math.max(1, query.page ?? 1);
  const and: Prisma.ProductWhereInput[] = [publicProductWhere()];

  if (query.q && query.q.trim()) {
    const q = query.q.trim().slice(0, 100);
    const terms = searchTerms(q);
    // Référence exacte, ou chaque mot présent dans le nom, le résumé, la description, les mots-clés ou la catégorie.
    and.push({
      OR: [
        { sku: { equals: q, mode: "insensitive" } },
        ...(terms.length
          ? [{
              AND: terms.map((t) => ({
                OR: [
                  { name: { contains: t, mode: "insensitive" as const } },
                  { shortDescription: { contains: t, mode: "insensitive" as const } },
                  { description: { contains: t, mode: "insensitive" as const } },
                  { tags: { has: t } },
                  { primaryCategory: { name: { contains: t, mode: "insensitive" as const } } },
                ],
              })),
            }]
          : []),
      ],
    });
  }
  if (query.publishedSince) and.push({ publishedAt: { gte: query.publishedSince } });
  if (query.ids) and.push({ id: { in: query.ids } });
  if (query.category) {
    const cat = await db.category.findUnique({ where: { slug: query.category }, select: { id: true, children: { select: { id: true } } } });
    const ids = cat ? [cat.id, ...cat.children.map((c) => c.id)] : ["__none__"];
    and.push({ OR: [{ primaryCategoryId: { in: ids } }, { categories: { some: { categoryId: { in: ids } } } }] });
  }
  let [minPrice, maxPrice] = [query.minPrice, query.maxPrice];
  if (minPrice != null && maxPrice != null && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
  if (minPrice != null) and.push({ priceCents: { gte: minPrice } });
  if (maxPrice != null) and.push({ priceCents: { lte: maxPrice } });
  if (query.featured) and.push({ isFeatured: true });
  if (query.available) and.push({ availability: { in: ["IN_STOCK", "LOW_STOCK", "ON_ORDER"] } });
  if (query.onSale) {
    const t = now();
    and.push({
      OR: [
        { salePriceCents: { not: null }, AND: [{ OR: [{ saleStartsAt: null }, { saleStartsAt: { lte: t } }] }, { OR: [{ saleEndsAt: null }, { saleEndsAt: { gt: t } }] }] },
        { promotions: { some: { promotion: { isActive: true, startsAt: { lte: t }, OR: [{ endsAt: null }, { endsAt: { gt: t } }] } } } },
      ],
    });
  }

  // Ordre stable : un critère secondaire (id) évite qu'un produit apparaisse sur deux pages.
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    query.sort === "price_asc"
      ? [{ priceCents: "asc" }, { id: "asc" }]
      : query.sort === "price_desc"
        ? [{ priceCents: "desc" }, { id: "asc" }]
        : query.sort === "popular"
          ? [{ salesCount: "desc" }, { publishedAt: "desc" }, { id: "asc" }]
          : [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }];

  const where = { AND: and };
  if (query.sort === "ranking" && query.ids) {
    // Classement des ventes : l'ordre vient de la liste d'identifiants, pas d'un champ du produit.
    const rows = await db.product.findMany({ where, include: productCardInclude });
    const rank = new Map(query.ids.map((id, i) => [id, i]));
    const sorted = rows.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
    const total = sorted.length;
    return { items: sorted.slice((page - 1) * perPage, page * perPage).map(toCard), total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) };
  }
  const [rows, total] = await Promise.all([
    db.product.findMany({ where, include: productCardInclude, orderBy, skip: (page - 1) * perPage, take: perPage }),
    db.product.count({ where }),
  ]);
  return { items: rows.map(toCard), total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export const getProductBySlug = cache(async (slug: string) => {
  const p = await db.product.findFirst({
    where: { slug, ...publicProductWhere() },
    include: {
      images: { orderBy: { position: "asc" } },
      variants: { where: { isActive: true }, orderBy: { position: "asc" }, include: { inventory: true } },
      primaryCategory: { include: { parent: true } },
      categories: { include: { category: true } },
      promotions: { include: { promotion: true } },
      inventory: true,
      seo: true,
      supplier: { select: { processingDaysMin: true, processingDaysMax: true, shippingDaysMin: true, shippingDaysMax: true, shipsFromCountry: true } },
    },
  });
  if (!p) return null;
  return { ...p, price: effectivePrice({ ...p, promotions: promoInputs(p.promotions) }), priceFor: (v: { id: string; priceCents: number | null }) => effectivePrice({ ...p, promotions: promoInputs(p.promotions) }, new Date(), v) };
});

export async function getApprovedReviews(productId: string, take = 20) {
  return db.review.findMany({
    where: { productId, status: "APPROVED" },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, rating: true, title: true, body: true, createdAt: true, adminReply: true, user: { select: { name: true } } },
  });
}

/** Produits similaires : même catégorie principale. Produits associés : liens définis par l'admin. */
/** Produits publiés désignés par leur slug, dans l'ordre demandé (liens d'articles de blog). */
export async function productCardsBySlugs(slugs: string[]) {
  if (slugs.length === 0) return [];
  const rows = await db.product.findMany({ where: { AND: [publicProductWhere(), { slug: { in: slugs } }] }, include: productCardInclude });
  return slugs.map((s) => rows.find((r) => r.slug === s)).filter((r): r is NonNullable<typeof r> => Boolean(r)).map(toCard);
}

export async function getRelatedProducts(productId: string, categoryId: string | null, take = 4) {
  const linked = await db.relatedProduct.findMany({
    where: { fromId: productId, to: publicProductWhere() },
    include: { to: { include: productCardInclude } },
    take,
  });
  const similar = categoryId
    ? await db.product.findMany({
        where: { AND: [publicProductWhere(), { primaryCategoryId: categoryId, id: { not: productId } }] },
        include: productCardInclude,
        orderBy: { salesCount: "desc" },
        take,
      })
    : [];
  return { associated: linked.map((l) => toCard(l.to)), similar: similar.map(toCard) };
}

export async function homeSections() {
  const base = { where: publicProductWhere(), include: productCardInclude, take: 8 } as const;
  const [latest, popular, onSale, categories, count] = await Promise.all([
    db.product.findMany({ ...base, orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }] }),
    // Meilleures ventes : uniquement des ventes payées réelles, et seulement s'il y en a assez.
    bestsellerRanking().then((r) => (r.enough ? listProducts({ ids: r.entries.map((e) => e.productId), sort: "ranking", perPage: 8 }).then((x) => x.items) : [])),
    homePromotions(),
    getNavCategories(),
    db.product.count({ where: publicProductWhere() }),
  ]);
  return { latest: latest.map(toCard), popular, onSale, categories, count };
}

/**
 * Univers et sous-catégories du menu : seuls ceux qui contiennent au moins un produit publié
 * apparaissent, pour ne jamais renvoyer vers une page vide.
 */
export const getNavCategories = cache(async () => {
  const count = { select: { primaryProducts: { where: publicProductWhere() }, products: { where: { product: publicProductWhere() } } } } as const;
  const rows = await db.category.findMany({
    where: { isVisible: true, parentId: null },
    orderBy: { position: "asc" },
    select: {
      id: true, name: true, slug: true, imageUrl: true, _count: count,
      children: { where: { isVisible: true }, orderBy: { position: "asc" }, select: { id: true, name: true, slug: true, imageUrl: true, _count: count } },
    },
  });
  // Un produit peut être relié à sa sous-catégorie par les deux liens : on garde le plus grand des deux comptes.
  const n = (c: { _count: { primaryProducts: number; products: number } }) => Math.max(c._count.primaryProducts, c._count.products);
  return rows
    .map((c) => ({
      id: c.id, name: c.name, slug: c.slug, imageUrl: c.imageUrl, own: n(c) > 0,
      children: c.children.filter((x) => n(x) > 0).map((x) => ({ id: x.id, name: x.name, slug: x.slug, imageUrl: x.imageUrl, count: n(x) })),
    }))
    .filter((c) => c.own || c.children.length > 0)
    .map((c) => ({ id: c.id, name: c.name, slug: c.slug, imageUrl: c.imageUrl, children: c.children, count: c.children.reduce((a, x) => a + x.count, 0) }));
});
export type NavCategory = Awaited<ReturnType<typeof getNavCategories>>[number];

/**
 * Rayons du carrousel d'accueil, avec leurs produits les plus récents.
 * Tant que la boutique n'a aucun produit publié, tous les rayons visibles sont montrés (« Bientôt disponible ») ;
 * dès le premier produit, seuls les rayons garnis apparaissent.
 */
export async function homeRayons() {
  const filled = await getNavCategories();
  const rows = await db.category.findMany({
    where: { isVisible: true, parentId: null },
    orderBy: { position: "asc" },
    select: { name: true, slug: true, description: true, children: { where: { isVisible: true }, orderBy: { position: "asc" }, select: { name: true, slug: true } } },
  });
  if (!filled.length) return rows.map((c) => ({ ...c, count: 0 }));
  const text = new Map(rows.map((c) => [c.slug, c.description]));
  return filled.map((c) => ({ slug: c.slug, name: c.name, description: text.get(c.slug) ?? null, count: c.count, children: c.children.map(({ slug, name }) => ({ slug, name })) }));
}

/** Photo la plus récente de chaque sous-rayon, pour illustrer ses liens. */
export async function childPhotos(slugs: string[]) {
  const rows = await db.product.findMany({
    where: { AND: [publicProductWhere(), { primaryCategory: { slug: { in: slugs } }, images: { some: {} } }] },
    distinct: ["primaryCategoryId"],
    orderBy: [{ primaryCategoryId: "asc" }, { publishedAt: "desc" }],
    select: { primaryCategory: { select: { slug: true } }, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } },
  });
  return new Map(rows.map((p) => [p.primaryCategory!.slug, p.images[0]?.url ?? null]));
}

/** Offres de l'accueil : produits des promotions mises en avant d'abord, puis les autres réductions réelles en cours. */
export async function homePromotions(take = 8) {
  const featured = await featuredPromotionIds();
  const [first, rest] = await Promise.all([
    featured.length ? listProducts({ ids: featured, onSale: true, perPage: take }) : Promise.resolve({ items: [] as ProductCardData[] }),
    listProducts({ onSale: true, perPage: take * 2 }),
  ]);
  const seen = new Set<string>();
  return [...first.items, ...rest.items].filter((p) => p.price.onSale && !seen.has(p.id) && seen.add(p.id)).slice(0, take);
}
