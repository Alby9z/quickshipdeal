import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/** Un article est public s'il est publié, ou programmé et dont la date est passée. */
export const publicPostWhere = (): Prisma.BlogPostWhereInput => ({
  OR: [{ status: "PUBLISHED" }, { status: "SCHEDULED", publishAt: { lte: new Date() } }],
});

export const PER_PAGE = 12;

export async function listPosts(page = 1, categorySlug?: string, tag?: string) {
  const where: Prisma.BlogPostWhereInput = { AND: [publicPostWhere(), categorySlug ? { category: { slug: categorySlug } } : {}, tag ? { tags: { has: tag } } : {}] };
  const [items, total] = await Promise.all([
    db.blogPost.findMany({ where, orderBy: [{ publishAt: "desc" }, { createdAt: "desc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { category: true, author: { select: { name: true } } } }),
    db.blogPost.count({ where }),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / PER_PAGE)) };
}

/** Catégories ayant au moins un article public (les catégories vides ne sont pas affichées). */
export function listBlogCategories() {
  return db.blogCategory.findMany({ where: { posts: { some: publicPostWhere() } }, orderBy: { name: "asc" }, include: { _count: { select: { posts: { where: publicPostWhere() } } } } });
}

export function relatedPosts(postId: string, categoryId: string | null, take = 3) {
  return db.blogPost.findMany({
    where: { AND: [publicPostWhere(), { id: { not: postId } }, categoryId ? { categoryId } : {}] },
    orderBy: [{ publishAt: "desc" }, { createdAt: "desc" }],
    take,
    include: { category: true },
  });
}

/** Slugs des produits liés dans le contenu Markdown (liens /produit/<slug>), sans doublon, dans l'ordre. */
export function productSlugsInContent(content: string) {
  const out: string[] = [];
  for (const m of content.matchAll(/\/produit\/([a-z0-9][a-z0-9-]{0,190})/g)) if (!out.includes(m[1]!)) out.push(m[1]!);
  return out;
}

/** Slug de catégorie boutique lié dans le contenu (premier lien /categorie/<slug>), pour l'appel à l'action. */
export function shopCategoryInContent(content: string) {
  return content.match(/\/categorie\/([a-z0-9][a-z0-9-]{0,190})/)?.[1] ?? null;
}

/** Temps de lecture estimé (230 mots/minute), minimum 1 minute. */
export function readingMinutes(content: string) {
  return Math.max(1, Math.round(content.split(/\s+/).filter(Boolean).length / 230));
}
