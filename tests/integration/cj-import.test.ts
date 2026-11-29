import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { resetDb } from "./helpers";
import { importCjProduct, cjDescriptionToText, availabilityFromStock } from "@/modules/suppliers/cj-import";
import type { CjProductDetail } from "@/integrations/cj/catalog";

// Fiche produit CJ de TEST, passée directement au service : aucun appel réseau.
const detail = (over: Partial<CjProductDetail> = {}): CjProductDetail => ({
  pid: "PID-1",
  name: "Dog Bed Test",
  sku: "CJTEST001",
  description: "<p>Soft <b>bed</b></p><p>Washable</p><img src='x'>",
  images: ["https://cf.cjdropshipping.com/a.jpg", "https://cf.cjdropshipping.com/b.jpg"],
  categoryId: "LEAF-1",
  weightGrams: 450,
  priceUsdCents: 1000,
  variants: [
    { vid: "V1", sku: "CJTEST001-S", name: "Small", image: null, priceUsdCents: 1000, weightGrams: 400, options: { Size: "S" }, inventory: 50 },
    { vid: "V2", sku: "CJTEST001-L", name: "Large", image: null, priceUsdCents: 1500, weightGrams: 600, options: { Size: "L" }, inventory: 0 },
  ],
  raw: {},
  ...over,
});

let supplierId = "";
beforeEach(async () => {
  await resetDb();
  const s = await db.supplier.create({ data: { name: "CJ", type: "CJDROPSHIPPING", marginRuleType: "percent", marginRuleValue: 10000 } });
  supplierId = s.id;
  await db.appSetting.create({ data: { key: "cj", value: { usdToEurRate: 0.9, rateUpdatedAt: null } } });
  await db.appSetting.create({ data: { key: "tax", value: { vatMode: "FRANCHISE", defaultVatRateBps: 2000 } } });
  const shop = await db.category.create({ data: { name: "Chiens", slug: "animaux-chiens" } });
  await db.supplierCategoryMap.createMany({
    data: [
      { supplierId, externalId: "l2:Pet/Dog", name: "Dog", level: 2, path: "Pet › Dog", categoryId: shop.id },
      { supplierId, externalId: "LEAF-1", name: "Dog Beds", level: 3, parentExternalId: "l2:Pet/Dog", path: "Pet › Dog › Dog Beds" },
    ],
  });
});

describe("import d'un produit CJ", () => {
  it("crée un brouillon avec photos, variantes, références CJ, prix convertis et catégorie héritée", async () => {
    const r = await importCjProduct(supplierId, "PID-1", undefined, detail());
    const p = await db.product.findUniqueOrThrow({ where: { id: r.productId }, include: { images: true, variants: { orderBy: { position: "asc" } }, supplierProducts: true, primaryCategory: true } });
    expect(p.status).toBe("DRAFT");
    expect(p.primaryCategory?.slug).toBe("animaux-chiens"); // 3e niveau non relié → parent
    expect(p.costPriceCents).toBe(900); // 10,00 $ × 0,9
    expect(p.priceCents).toBe(1890); // +100 % = 18,00 € → arrondi 18,90 € (franchise de TVA)
    expect(p.images.map((i) => i.url)).toHaveLength(2);
    expect(p.description).toBe("Soft bed\n\nWashable");
    expect(p.trackInventory).toBe(false);
    expect(p.variants.map((v) => [v.sku, v.availability, v.priceCents])).toEqual([
      ["CJ-CJTEST001-S", "IN_STOCK", null],
      ["CJ-CJTEST001-L", "OUT_OF_STOCK", 2790], // 15 $ × 0,9 = 13,50 € → 27,00 € → 27,90 €
    ]);
    expect(p.supplierProducts.map((s) => [s.externalId, s.externalProductId]).sort()).toEqual([["V1", "PID-1"], ["V2", "PID-1"]]);
  });

  it("refuse un second import du même produit", async () => {
    await importCjProduct(supplierId, "PID-1", undefined, detail());
    await expect(importCjProduct(supplierId, "PID-1", undefined, detail())).rejects.toThrow("déjà importé");
  });

  it("refuse d'importer sans taux de conversion ni règle de marge", async () => {
    await db.appSetting.update({ where: { key: "cj" }, data: { value: { usdToEurRate: null, rateUpdatedAt: null } } });
    await expect(importCjProduct(supplierId, "PID-1", undefined, detail())).rejects.toThrow("taux de conversion");
    await db.supplier.update({ where: { id: supplierId }, data: { marginRuleType: "none" } });
    await expect(importCjProduct(supplierId, "PID-1", undefined, detail())).rejects.toThrow("règle de marge");
  });

  it("garde un produit à variante unique sans créer de variante, avec le vid CJ", async () => {
    const r = await importCjProduct(supplierId, "PID-2", undefined, detail({ pid: "PID-2", sku: "CJTEST002", variants: [{ vid: "V9", sku: "CJTEST002-A", name: "Default", image: null, priceUsdCents: 1000, weightGrams: null, options: {}, inventory: 3 }] }));
    const p = await db.product.findUniqueOrThrow({ where: { id: r.productId }, include: { variants: true, supplierProducts: true } });
    expect(p.variants).toHaveLength(0);
    expect(p.availability).toBe("LOW_STOCK");
    expect(p.supplierProducts[0]).toMatchObject({ externalId: "V9", externalSku: "CJTEST002-A", variantId: null });
  });
});

describe("utilitaires d'import", () => {
  it("convertit la description HTML en texte", () => {
    expect(cjDescriptionToText("<div>A&nbsp;B<br>C</div>")).toBe("A B\n\nC");
    expect(cjDescriptionToText("")).toBeNull();
  });
  it("déduit la disponibilité du stock", () => {
    expect(availabilityFromStock(null)).toBe("ON_ORDER");
    expect(availabilityFromStock(0)).toBe("OUT_OF_STOCK");
    expect(availabilityFromStock(4)).toBe("LOW_STOCK");
    expect(availabilityFromStock(40)).toBe("IN_STOCK");
  });
});
