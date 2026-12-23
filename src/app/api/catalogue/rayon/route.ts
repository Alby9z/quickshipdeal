import { z } from "zod";
import { db } from "@/lib/db";
import { filledCategoryWhere, listProducts, publicProductWhere } from "@/modules/catalog/repository";
import { buildProductOptions } from "@/modules/catalog/product-options";
import { effectivePrice, promoInputs } from "@/modules/pricing/pricing";
import type { ProductCardData } from "@/modules/catalog/repository";

type Choice = { id: string; label: string; unitCents: number };
export type CategoryPage = { items: ProductCardData[]; total: number; pages: number; page: number; choices: Record<string, Choice[]> };

const querySchema = z.object({
  categorie: z.string().min(1).max(150),
  page: z.coerce.number().int().min(1).max(100_000),
});

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const query = querySchema.safeParse({ categorie: search.get("categorie"), page: search.get("page") ?? 1 });
  if (!query.success) return Response.json({ error: "Rayon invalide." }, { status: 400 });

  const { categorie, page } = query.data;
  const category = await db.category.findFirst({
    where: { slug: categorie, OR: [filledCategoryWhere(), { isVisible: true, children: { some: filledCategoryWhere() } }] },
    select: { id: true },
  });
  if (!category) return Response.json({ error: "Ce rayon n’est plus disponible." }, { status: 404 });

  const result = await listProducts({ category: categorie, page, perPage: 12 });
  const withOptions = result.items.filter((item) => item.hasVariants);
  const rows = withOptions.length ? await db.product.findMany({
    where: { ...publicProductWhere(), id: { in: withOptions.map((item) => item.id) } },
    include: {
      promotions: { include: { promotion: true } },
      variants: { where: { isActive: true }, orderBy: { position: "asc" }, include: { inventory: true } },
      inventory: true,
    },
  }) : [];
  const choices = Object.fromEntries(rows.map((product) => {
    const priceInput = { ...product, promotions: promoInputs(product.promotions) };
    const now = new Date();
    const { variants } = buildProductOptions({
      name: product.name,
      availability: product.availability,
      price: effectivePrice(priceInput, now),
      stock: null,
      images: [],
      variants: product.variants.map((variant) => {
        const inventory = variant.inventory ?? product.inventory;
        const stock = product.trackInventory && inventory ? inventory.quantity - inventory.reserved : null;
        return {
          ...variant,
          stock,
          availability: stock !== null && stock <= 0 && variant.availability !== "ON_ORDER" && variant.availability !== "DISCONTINUED" ? "OUT_OF_STOCK" : variant.availability,
          price: effectivePrice(priceInput, now, variant),
          imageUrl: null,
        };
      }),
    });
    return [product.id, variants.filter((variant) => variant.available).map(({ id, label, unitCents }) => ({ id, label, unitCents }))];
  }));
  return Response.json({ items: result.items, total: result.total, pages: result.pages, page: result.page, choices } satisfies CategoryPage);
}
