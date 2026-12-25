import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { filledCategoryWhere, publicProductWhere } from "@/modules/catalog/repository";
import { publicPostWhere } from "@/modules/blog/queries";

// Généré à la demande (pas au build) : le build ne dépend pas de la base.
export const dynamic = "force-dynamic";

const PAGE_PATHS: Record<string, string> = { about: "/a-propos", faq: "/faq", shipping: "/politique-de-livraison", returns: "/politique-de-retour", terms: "/cgv", privacy: "/confidentialite", cookies: "/cookies" };

/** Sitemap dynamique : uniquement les contenus publiés et indexables. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  // Respecte les noindex éditoriaux des produits, catégories, articles et pages CMS.
  const indexable = { OR: [{ seo: null }, { seo: { noIndex: false } }] };
  const [products, categories, posts, pages] = await Promise.all([
    // AND explicite : un « OR » ajouté par décomposition écraserait celui de publicProductWhere (date de publication).
    db.product.findMany({ where: { AND: [publicProductWhere(), indexable] }, select: { slug: true, updatedAt: true } }),
    // Catégories avec produits, et univers (catégories parentes) dont une sous-catégorie a des produits : tous deux indexables.
    db.category.findMany({ where: { AND: [{ OR: [filledCategoryWhere(), { isVisible: true, children: { some: filledCategoryWhere() } }] }, indexable] }, select: { slug: true, updatedAt: true } }),
    db.blogPost.findMany({ where: { AND: [publicPostWhere(), indexable] }, select: { slug: true, updatedAt: true } }),
    db.page.findMany({ where: { AND: [{ status: "PUBLISHED" }, indexable] }, select: { key: true, updatedAt: true } }),
  ]);
  const blogCategories = await db.blogCategory.findMany({ where: { posts: { some: publicPostWhere() } }, select: { slug: true } });
  const statics = ["", "/boutique", "/catalogue", "/categories", "/noel", "/nouveautes", "/meilleures-ventes", "/selection", "/promotions", "/livraison", "/retours", "/contact", "/blog", "/newsletter", "/mentions-legales"];
  return [
    ...statics.map((p) => ({ url: `${base}${p}`, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.6 })),
    ...categories.map((c) => ({ url: `${base}/categorie/${c.slug}`, lastModified: c.updatedAt, priority: 0.7 })),
    ...products.map((p) => ({ url: `${base}/produit/${p.slug}`, lastModified: p.updatedAt, priority: 0.8 })),
    ...posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.updatedAt, priority: 0.5 })),
    ...blogCategories.map((c) => ({ url: `${base}/blog/categorie/${c.slug}`, priority: 0.4 })),
    ...pages.filter((p) => PAGE_PATHS[p.key]).map((p) => ({ url: `${base}${PAGE_PATHS[p.key]}`, lastModified: p.updatedAt, priority: 0.3 })),
  ];
}
