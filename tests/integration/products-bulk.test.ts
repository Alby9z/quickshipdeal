import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { makeProduct, makeStaff, resetDb } from "./helpers";
import { bulkUpdateProducts } from "@/modules/products/service";

beforeEach(resetDb);

describe("actions groupées sur les produits", () => {
  it("ne publie que les produits complets (photo, catégorie, prix) et explique les refus", async () => {
    const staff = await makeStaff();
    const cat = await db.category.create({ data: { name: "Maison", slug: "maison-test" } });
    const ok = await makeProduct();
    const incomplete = await makeProduct();
    await db.product.updateMany({ where: { id: { in: [ok.id, incomplete.id] } }, data: { status: "DRAFT" } });
    await db.product.update({ where: { id: ok.id }, data: { primaryCategoryId: cat.id, images: { create: { url: "https://example.test/a.jpg", alt: "photo" } } } });
    const r = await bulkUpdateProducts([ok.id, incomplete.id], "publish", staff.id);
    expect(r.done).toBe(1);
    expect(r.refused[0]?.reason).toContain("aucune photo");
    expect((await db.product.findUniqueOrThrow({ where: { id: ok.id } })).status).toBe("PUBLISHED");
    expect((await db.product.findUniqueOrThrow({ where: { id: incomplete.id } })).status).toBe("DRAFT");
  });

  it("ajoute et retire de « Notre sélection »", async () => {
    const staff = await makeStaff();
    const p = await makeProduct();
    await bulkUpdateProducts([p.id], "feature", staff.id);
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).isFeatured).toBe(true);
    await bulkUpdateProducts([p.id], "unfeature", staff.id);
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).isFeatured).toBe(false);
  });
});
