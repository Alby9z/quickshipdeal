import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { productCardInclude, publicProductWhere, toCard } from "@/modules/catalog/repository";

/**
 * Flux catalogue pour l'AI Marketing Manager (hub DigiProgTech), en LECTURE SEULE.
 * Uniquement les produits publiés et visibles en boutique, avec les informations déjà publiques
 * (nom, prix affiché, promotion réelle, disponibilité, image, note moyenne). Jamais : prix d'achat,
 * fournisseur, stock exact, commandes, clients, adresses. Le prix vient du même calcul que la boutique
 * (effectivePrice) : le hub ne peut pas afficher un prix différent de celui du site.
 */
export const marketingInclude = {
  ...productCardInclude,
  categories: { include: { category: { select: { slug: true, name: true } } } },
} satisfies Prisma.ProductInclude;

type Row = Prisma.ProductGetPayload<{ include: typeof marketingInclude }>;

export type MarketingProduct = {
  id: string; sku: string; slug: string; url: string; name: string; shortDescription: string | null; brand: string | null;
  category: { slug: string; name: string } | null; categories: string[]; tags: string[];
  priceCents: number; compareAtCents: number | null; discountPercent: number | null; offer: { label: string; endsAt: string | null } | null;
  currency: string; availability: string; image: { url: string; alt: string | null } | null;
  ratingAverage: number | null; ratingCount: number; salesCount: number; isNew: boolean; publishedAt: string | null; updatedAt: string;
};

export function toMarketingProduct(p: Row, base = siteUrl()): MarketingProduct {
  const c = toCard(p);
  return {
    id: c.id, sku: c.sku, slug: c.slug, url: `${base}/produit/${encodeURIComponent(c.slug)}`, name: c.name,
    shortDescription: p.shortDescription ?? null, brand: p.brand ?? null,
    category: c.category ? { slug: c.category.slug, name: c.category.name } : null,
    categories: [...new Set(p.categories.map((x) => x.category.slug))], tags: p.tags,
    priceCents: c.price.unitCents, compareAtCents: c.price.compareAtCents, discountPercent: c.price.discountPercent,
    offer: c.offer ? { label: c.offer.label, endsAt: c.offer.endsAt ? new Date(c.offer.endsAt).toISOString() : null } : null,
    currency: p.currency, availability: c.availability, image: c.image ? { url: c.image.url, alt: c.image.alt ?? null } : null,
    ratingAverage: c.ratingAverage, ratingCount: c.ratingCount, salesCount: p.salesCount, isNew: c.isNew,
    publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null, updatedAt: p.updatedAt.toISOString(),
  };
}

export async function marketingCatalogue(q: { page: number; perPage: number; updatedSince?: Date }) {
  const where: Prisma.ProductWhereInput = { AND: [publicProductWhere(), ...(q.updatedSince ? [{ updatedAt: { gte: q.updatedSince } }] : [])] };
  const [rows, total] = await Promise.all([
    db.product.findMany({ where, include: marketingInclude, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: (q.page - 1) * q.perPage, take: q.perPage }),
    db.product.count({ where }),
  ]);
  return { items: rows.map((r) => toMarketingProduct(r)), total, page: q.page, perPage: q.perPage, pages: Math.max(1, Math.ceil(total / q.perPage)) };
}
