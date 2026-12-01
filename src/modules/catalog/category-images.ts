import "server-only";
import { db } from "@/lib/db";

/**
 * Vignettes des catégories : chaque catégorie sans image reçoit la photo principale d'un de ses produits
 * publiés (mis en avant d'abord, puis meilleures ventes, puis le plus récent). Une image choisie à la main
 * dans l'administration (qui n'est pas une photo produit) n'est jamais remplacée.
 * Avec refresh, les vignettes issues d'une photo produit sont recalculées (ex. produit dépublié).
 */
export async function refreshCategoryImages(refresh = false) {
  const cats = await db.category.findMany({ select: { id: true, slug: true, parentId: true, imageUrl: true } });
  const productImageUrls = new Set(
    (await db.productImage.findMany({ where: { url: { in: cats.map((c) => c.imageUrl).filter((u): u is string => Boolean(u)) } }, select: { url: true } })).map((i) => i.url),
  );
  const used = new Set<string>();
  const updated: string[] = [];

  async function pick(categoryIds: string[]) {
    const products = await db.product.findMany({
      where: { status: "PUBLISHED", deletedAt: null, OR: [{ primaryCategoryId: { in: categoryIds } }, { categories: { some: { categoryId: { in: categoryIds } } } }], images: { some: {} } },
      orderBy: [{ isFeatured: "desc" }, { salesCount: "desc" }, { publishedAt: "desc" }],
      take: 12,
      select: { images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } },
    });
    const urls = products.map((p) => p.images[0]?.url).filter((u): u is string => Boolean(u));
    return urls.find((u) => !used.has(u)) ?? urls[0] ?? null;
  }

  // Sous-catégories d'abord, puis univers (qui évitent de reprendre la même photo qu'une sous-catégorie).
  const ordered = [...cats.filter((c) => c.parentId), ...cats.filter((c) => !c.parentId)];
  for (const c of ordered) {
    const auto = !c.imageUrl || (refresh && productImageUrls.has(c.imageUrl));
    if (!auto) {
      if (c.imageUrl) used.add(c.imageUrl);
      continue;
    }
    const ids = c.parentId ? [c.id] : [c.id, ...cats.filter((x) => x.parentId === c.id).map((x) => x.id)];
    const url = await pick(ids);
    if (url) used.add(url);
    if (url !== c.imageUrl) {
      await db.category.update({ where: { id: c.id }, data: { imageUrl: url } });
      updated.push(c.slug);
    }
  }
  return { updated: updated.length, slugs: updated };
}
