import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { productCardInclude, publicProductWhere, toCard } from "@/modules/catalog/repository";
import { CHRISTMAS_KEYWORDS, GIFT_KEYWORDS } from "./christmas";

const matchAny = (words: string[]): Prisma.ProductWhereInput[] => [
  ...words.map((w) => ({ name: { contains: w, mode: "insensitive" as const } })),
  { tags: { hasSome: words } },
];

const popularFirst: Prisma.ProductOrderByWithRelationInput[] = [{ isFeatured: "desc" }, { salesCount: "desc" }, { publishedAt: "desc" }];

/**
 * Sélection de Noël, construite uniquement à partir du catalogue réel publié :
 * produits dont le nom ou les étiquettes évoquent Noël, coffrets et sets cadeaux, puis idées par budget.
 * Aucun produit n'est présenté comme « de Noël » s'il n'en porte pas la mention.
 */
export async function christmasSelection() {
  const base = publicProductWhere();
  const christmas = await db.product.findMany({ where: { AND: [base, { OR: matchAny(CHRISTMAS_KEYWORDS) }] }, include: productCardInclude, orderBy: popularFirst, take: 24 });
  const seen = christmas.map((p) => p.id);
  const gifts = await db.product.findMany({ where: { AND: [base, { id: { notIn: seen } }, { OR: matchAny(GIFT_KEYWORDS) }] }, include: productCardInclude, orderBy: popularFirst, take: 12 });
  seen.push(...gifts.map((p) => p.id));
  const [under20, under50] = await Promise.all([
    db.product.findMany({ where: { AND: [base, { id: { notIn: seen } }, { priceCents: { lte: 2000 } }] }, include: productCardInclude, orderBy: popularFirst, take: 8 }),
    db.product.findMany({ where: { AND: [base, { id: { notIn: seen } }, { priceCents: { gt: 2000, lte: 5000 } }] }, include: productCardInclude, orderBy: popularFirst, take: 8 }),
  ]);
  return { christmas: christmas.map(toCard), gifts: gifts.map(toCard), under20: under20.map(toCard), under50: under50.map(toCard) };
}
