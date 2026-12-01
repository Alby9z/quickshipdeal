import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { resetDb } from "./helpers";
import { SEED_CATEGORIES } from "../../prisma/seed-data/categories";
import { applyCjCategorySuggestions, CJ_CATEGORY_SUGGESTIONS } from "@/modules/suppliers/cj-category-suggestions";

const shopSlugs = new Set(SEED_CATEGORIES.flatMap((u) => u.children.map((c) => c.slug)));

let supplierId = "";
beforeEach(async () => {
  await resetDb();
  supplierId = (await db.supplier.create({ data: { name: "CJ", type: "CJDROPSHIPPING", isEnabled: true, marginRuleType: "percent", marginRuleValue: 10000 } })).id;
  for (const [i, u] of SEED_CATEGORIES.entries()) {
    const parent = await db.category.create({ data: { name: u.name, slug: u.slug, position: i } });
    await db.category.createMany({ data: u.children.map((c, j) => ({ name: c.name, slug: c.slug, parentId: parent.id, position: j })) });
  }
});

const row = (externalId: string, path: string, level: number, categoryId: string | null = null) =>
  db.supplierCategoryMap.create({ data: { supplierId, externalId, path, name: path.split(" › ").at(-1)!, level, categoryId } });

describe("correspondances CJ proposées", () => {
  it("ne pointe que vers des sous-catégories qui existent dans la boutique", () => {
    expect(Object.values(CJ_CATEGORY_SUGGESTIONS).filter((s) => !shopSlugs.has(s))).toEqual([]);
  });

  it("remplit seulement les lignes non reliées, sans écraser un choix de l'administrateur", async () => {
    const chats = await db.category.findUniqueOrThrow({ where: { slug: "animaux-chats" } });
    await row("1", "Pet Supplies › Pet Toys", 2);
    await row("2", "Pet Supplies › Pet Bedding", 2, chats.id); // choix manuel
    await row("3", "Women's Clothing › Bottoms", 2); // hors périmètre
    const r = await applyCjCategorySuggestions(supplierId);
    expect(r).toEqual({ applied: 1, missingShopCategories: [] });
    const rows = await db.supplierCategoryMap.findMany({ orderBy: { externalId: "asc" }, include: { category: { select: { slug: true } } } });
    expect(rows.map((m) => m.category?.slug ?? null)).toEqual(["animaux-accessoires-et-jouets", "animaux-chats", null]);
  });
});
