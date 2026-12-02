import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { resetDb } from "./helpers";
import { importCjProduct } from "@/modules/suppliers/cj-import";
import { bestAvailability, syncCjProducts } from "@/modules/suppliers/cj-sync";
import type { CjProductDetail } from "@/integrations/cj/catalog";
import { CjApiError } from "@/integrations/cj/client";

// Clé factice pour que l'adaptateur CJ se dise configuré ; aucun appel réseau (fetchProduct est simulé).
process.env.CJ_API_KEY = "CJ0000000@api@test-key";

const detail = (over: Partial<CjProductDetail> = {}): CjProductDetail => ({
  pid: "PID-1",
  name: "Dog Bed Test",
  sku: "CJTEST001",
  description: null,
  images: [],
  categoryId: null,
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
  const s = await db.supplier.create({ data: { name: "CJ", type: "CJDROPSHIPPING", isEnabled: true, marginRuleType: "percent", marginRuleValue: 10000 } });
  supplierId = s.id;
  await db.appSetting.create({ data: { key: "cj", value: { usdToEurRate: 0.9, rateUpdatedAt: null } } });
  await db.appSetting.create({ data: { key: "tax", value: { vatMode: "FRANCHISE", defaultVatRateBps: 2000 } } });
});

describe("synchronisation des produits CJ", () => {
  it("met à jour coûts et stocks des variantes, garde le prix de vente sans marge automatique et alerte", async () => {
    const { productId } = await importCjProduct(supplierId, "PID-1", undefined, detail());
    const r = await syncCjProducts({
      fetchProduct: async () =>
        detail({
          priceUsdCents: 1200,
          variants: [
            { ...detail().variants[0]!, priceUsdCents: 1200, inventory: 3 },
            { ...detail().variants[1]!, inventory: 40 },
          ],
        }),
    });
    expect(r).toMatchObject({ status: "done", products: 1, errors: 0, priceChanges: 1 });
    const p = await db.product.findUniqueOrThrow({ where: { id: productId }, include: { variants: { orderBy: { position: "asc" } } } });
    expect(p.costPriceCents).toBe(1080); // 12 $ × 0,9
    expect(p.priceCents).toBe(1890); // inchangé : marge automatique désactivée
    expect(p.availability).toBe("IN_STOCK"); // meilleure variante
    expect(p.variants.map((v) => [v.costPriceCents, v.availability])).toEqual([[1080, "LOW_STOCK"], [1350, "IN_STOCK"]]);
    expect(await db.notification.count({ where: { type: "supplier_price_change" } })).toBe(1);
    const sync = await db.supplierSync.findUniqueOrThrow({ where: { id: (r as { syncId: string }).syncId } });
    expect(sync.status).toBe("SUCCESS");
  });

  it("ne modifie jamais le prix de vente, même avec l'ancien réglage de marge automatique", async () => {
    await db.supplier.update({ where: { id: supplierId }, data: { autoApplyMargin: true } });
    const { productId } = await importCjProduct(supplierId, "PID-1", undefined, detail({ variants: [] }));
    const before = await db.product.findUniqueOrThrow({ where: { id: productId } });
    await syncCjProducts({ fetchProduct: async () => detail({ priceUsdCents: 2000, variants: [] }) });
    const p = await db.product.findUniqueOrThrow({ where: { id: productId } });
    expect(p.costPriceCents).toBe(1800);
    expect(p.priceCents).toBe(before.priceCents);
    expect(await db.priceHistory.count({ where: { productId, source: "margin_rule" } })).toBe(0);
    expect(await db.notification.count({ where: { type: "supplier_price_change" } })).toBe(1);
  });

  it("historise chaque changement de coût d'une référence CJ, même si le coût du produit ne bouge pas", async () => {
    const { productId } = await importCjProduct(supplierId, "PID-1", undefined, detail());
    // Seule la variante L change de prix ; le prix CJ du produit (donc son coût) reste identique.
    const r = await syncCjProducts({ fetchProduct: async () => detail({ variants: [detail().variants[0]!, { ...detail().variants[1]!, priceUsdCents: 1700 }] }) });
    expect(r).toMatchObject({ status: "done", priceChanges: 1 });
    const rows = await db.priceHistory.findMany({ where: { productId, source: "supplier_sync" } });
    expect(rows.filter((h) => h.field === "costPriceCents" && h.variantId == null)).toHaveLength(0);
    const sp = rows.filter((h) => h.field === "supplierCostCents");
    expect(sp).toHaveLength(1);
    expect(sp[0]).toMatchObject({ oldValueCents: 1350, newValueCents: 1530 });
    expect(sp[0]!.reason).toContain("CJTEST001-L");
  });

  it("un simple changement de taux USD → EUR recalcule les coûts sans alerte par produit", async () => {
    const { productId } = await importCjProduct(supplierId, "PID-1", undefined, detail());
    await db.appSetting.update({ where: { key: "cj" }, data: { value: { usdToEurRate: 0.8, previousUsdToEurRate: 0.9, rateUpdatedAt: null } } });
    await syncCjProducts({ fetchProduct: async () => detail() });
    const p = await db.product.findUniqueOrThrow({ where: { id: productId } });
    expect(p.costPriceCents).toBe(800);
    expect(await db.notification.count({ where: { type: "supplier_price_change" } })).toBe(0);
    expect(await db.priceHistory.count({ where: { productId, field: "costPriceCents", source: "supplier_sync" } })).toBeGreaterThan(0);
    // Une vraie hausse CJ en même temps reste signalée.
    await db.supplierProduct.updateMany({ data: { lastSyncedAt: new Date(0) } });
    await syncCjProducts({ fetchProduct: async () => detail({ priceUsdCents: 1500 }) });
    expect(await db.notification.count({ where: { type: "supplier_price_change" } })).toBe(1);
  });

  it("marque une variante disparue chez CJ comme arrêtée", async () => {
    const { productId } = await importCjProduct(supplierId, "PID-1", undefined, detail());
    const r = await syncCjProducts({ fetchProduct: async () => detail({ variants: [detail().variants[0]!] }) });
    expect(r).toMatchObject({ status: "done", errors: 0 });
    const v = await db.productVariant.findMany({ where: { productId }, orderBy: { position: "asc" } });
    expect(v.map((x) => x.availability)).toEqual(["IN_STOCK", "DISCONTINUED"]);
  });

  it("retente une erreur passagère de CJ (délai, limite de fréquence) avant d'abandonner", async () => {
    await importCjProduct(supplierId, "PID-1", undefined, detail());
    let calls = 0;
    const r = await syncCjProducts({
      retryDelayMs: 1,
      fetchProduct: async () => {
        calls++;
        if (calls === 1) throw new CjApiError("CJ injoignable : timeout");
        return detail();
      },
    });
    expect(calls).toBe(2);
    expect(r).toMatchObject({ status: "done", errors: 0, updated: 2 });
  });

  it("prévient l'administrateur quand un produit en ligne devient indisponible chez CJ", async () => {
    const { productId } = await importCjProduct(supplierId, "PID-1", undefined, detail());
    await db.product.update({ where: { id: productId }, data: { status: "PUBLISHED" } });
    await syncCjProducts({ fetchProduct: async () => detail({ variants: detail().variants.map((v) => ({ ...v, inventory: 0 })) }) });
    expect((await db.product.findUniqueOrThrow({ where: { id: productId } })).availability).toBe("OUT_OF_STOCK");
    expect(await db.notification.count({ where: { type: "supplier_product_unavailable" } })).toBe(1);
  });

  it("n'invente rien quand CJ ne répond pas : valeurs conservées, échec journalisé", async () => {
    const { productId } = await importCjProduct(supplierId, "PID-1", undefined, detail());
    const before = await db.product.findUniqueOrThrow({ where: { id: productId } });
    const r = await syncCjProducts({ fetchProduct: async () => { throw new Error("CJ injoignable"); } });
    expect(r).toMatchObject({ status: "done", errors: 1 });
    const after = await db.product.findUniqueOrThrow({ where: { id: productId } });
    expect([after.costPriceCents, after.availability]).toEqual([before.costPriceCents, before.availability]);
    const sync = await db.supplierSync.findFirstOrThrow({ where: { kind: "cj_products" } });
    expect(sync.status).toBe("FAILED");
  });

  it("ne relance pas une synchro trop récente ni sans taux de change", async () => {
    await importCjProduct(supplierId, "PID-1", undefined, detail());
    await syncCjProducts({ fetchProduct: async () => detail() });
    expect(await syncCjProducts({ minIntervalMs: 3_600_000, fetchProduct: async () => detail() })).toEqual({ status: "skipped", reason: "Synchronisation récente" });
    await db.appSetting.update({ where: { key: "cj" }, data: { value: { usdToEurRate: null, rateUpdatedAt: null } } });
    expect(await syncCjProducts({ fetchProduct: async () => detail() })).toMatchObject({ status: "skipped" });
  });

  it("résume la disponibilité des variantes", () => {
    expect(bestAvailability(["OUT_OF_STOCK", "LOW_STOCK"])).toBe("LOW_STOCK");
    expect(bestAvailability([])).toBe("DISCONTINUED");
  });
});
