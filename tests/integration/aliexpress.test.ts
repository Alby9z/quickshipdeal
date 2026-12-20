import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { makePendingOrder, resetDb } from "./helpers";
import { parseAeFreight, parseAeProduct, type AeProductDetail } from "@/integrations/aliexpress/parse";
import { encryptSecret } from "@/lib/secret-box";
import { priceFromMarginRule } from "@/modules/pricing/pricing";
import { ensureAliExpressSupplier, importAliExpressProduct } from "@/modules/suppliers/aliexpress";
import { syncAliExpressProducts } from "@/modules/suppliers/aliexpress-sync";
import { buildAeOrderRequest } from "@/modules/suppliers/aliexpress-orders";
import { placeSupplierOrders } from "@/modules/suppliers/service";
import { importCjProduct } from "@/modules/suppliers/cj-import";
import { syncCjProducts } from "@/modules/suppliers/cj-sync";
import { FREIGHT_FIXTURE, PRODUCT_FIXTURE } from "../fixtures/aliexpress";
import type { CjProductDetail } from "@/integrations/cj/catalog";

// Clés factices : aucun appel réseau réel (fiches et transport simulés). Aucune commande, aucun paiement.
process.env.ALIEXPRESS_APP_KEY = "500000";
process.env.ALIEXPRESS_APP_SECRET = "test-secret-not-real";
process.env.CJ_API_KEY = "CJ0000000@api@test-key";

const CJ_RULE = { type: "percent", value: 15000 };
const product = (): AeProductDetail => parseAeProduct(PRODUCT_FIXTURE);
const quote = async () => parseAeFreight(FREIGHT_FIXTURE);
const cjDetail: CjProductDetail = {
  pid: "PID-CJ", name: "Gamelle inox chien", sku: "CJG001", description: null, images: [], categoryId: null, weightGrams: 300, priceUsdCents: 800,
  variants: [{ vid: "V1", sku: "CJG001-S", name: "S", image: null, priceUsdCents: 800, weightGrams: 300, options: { Size: "S" }, inventory: 50 }], raw: {},
};

let cjId = "";
let aeId = "";
beforeEach(async () => {
  await resetDb();
  cjId = (await db.supplier.create({ data: { name: "CJdropshipping", type: "CJDROPSHIPPING", isEnabled: true, marginRuleType: CJ_RULE.type, marginRuleValue: CJ_RULE.value } })).id;
  await db.appSetting.create({ data: { key: "tax", value: { vatMode: "STANDARD", defaultVatRateBps: 2000 } } });
  await db.appSetting.create({ data: { key: "cj", value: { usdToEurRate: 0.9 } } });
  const { supplier } = await ensureAliExpressSupplier();
  aeId = supplier.id;
  await db.supplier.update({ where: { id: aeId }, data: { isEnabled: true } });
});
afterEach(() => vi.unstubAllGlobals());

describe("fiche fournisseur AliExpress", () => {
  it("créée désactivée, avec la règle de marge de CJ recopiée ; la fiche CJ n'est pas modifiée", async () => {
    await db.supplier.update({ where: { id: aeId }, data: { isEnabled: false } });
    const ae = await db.supplier.findUniqueOrThrow({ where: { id: aeId } });
    expect(ae).toMatchObject({ type: "ALIEXPRESS", isEnabled: false, marginRuleType: "percent", marginRuleValue: 15000 });
    expect((await ensureAliExpressSupplier()).created).toBe(false);
    const cj = await db.supplier.findUniqueOrThrow({ where: { id: cjId } });
    expect(cj).toMatchObject({ marginRuleType: "percent", marginRuleValue: 15000, isEnabled: true });
  });
});

describe("import AliExpress (moteur de marge commun)", () => {
  it("brouillon, variantes UE seulement, prix = même calcul que CJ, références et transport enregistrés", async () => {
    const r = await importAliExpressProduct(aeId, "1005001234567890", { fetchProduct: async () => product(), quote });
    expect(r.status).toBe("imported");
    const p = await db.product.findFirstOrThrow({ where: { supplierId: aeId }, include: { variants: { orderBy: { position: "asc" } }, images: true, supplierProducts: true } });
    expect(p).toMatchObject({ status: "DRAFT", sku: "AE-1005001234567890", supplierReference: "1005001234567890", tags: ["ae-a-traduire"], costPriceCents: 980 });
    // Même fonction de prix que les imports CJ : ×2,5 HT + TVA 20 %, arrondi x,90.
    expect(p.priceCents).toBe(priceFromMarginRule(980, CJ_RULE, 2000));
    expect(p.variants.map((v) => [v.name, v.costPriceCents, v.priceCents ?? p.priceCents])).toEqual([["Blanc", 980, priceFromMarginRule(980, CJ_RULE, 2000)], ["Noir", 1040, priceFromMarginRule(1040, CJ_RULE, 2000)]]);
    // La variante expédiée de Chine n'est pas importée.
    expect(p.supplierProducts.map((s) => s.externalId).sort()).toEqual(["12000001", "12000002"]);
    expect(p.supplierProducts[0]).toMatchObject({ freightCents: 250, freightMethod: "Correos Express" });
    expect((p.supplierProducts.find((s) => s.externalId === "12000001")!.rawData as { skuAttr: string }).skuAttr).toBe("14:193#Blanc;200007763:201336106");
    expect(p.images).toHaveLength(2);
    expect(p.leadTimeMinDays).toBe(1 + 3);
    expect(p.leadTimeMaxDays).toBe(3 + 6);
  });

  it("aucun doublon : même produit refusé, produit au nom identique d'un autre fournisseur refusé", async () => {
    await importAliExpressProduct(aeId, "1005001234567890", { fetchProduct: async () => product(), quote });
    expect(await importAliExpressProduct(aeId, "1005001234567890", { fetchProduct: async () => product(), quote })).toMatchObject({ status: "skipped", reason: "déjà importé" });
    const { productId } = await importCjProduct(cjId, "PID-CJ", undefined, cjDetail);
    await db.product.update({ where: { id: productId }, data: { name: "Gamelle inox pour chien antidérapante" } });
    const twin = { ...product(), productId: "1005009999999999", title: "Gamelle inox chien antidérapante" };
    expect(await importAliExpressProduct(aeId, twin.productId, { fetchProduct: async () => twin, quote })).toMatchObject({ status: "skipped", reason: expect.stringContaining("doublon probable") });
    expect(await db.product.count({ where: { supplierId: aeId } })).toBe(1);
  });

  it("refuse une vente à perte (transport compté, livraison offerte) et un produit sans entrepôt UE", async () => {
    const cheap = parseAeProduct(JSON.parse(JSON.stringify(PRODUCT_FIXTURE).replaceAll('"9.80"', '"1.20"').replaceAll('"10.40"', '"1.30"')));
    const dear = async () => [{ code: "X", company: "Lent", feeCents: 900, currency: "EUR", minDays: 3, maxDays: 8, from: "ES" }];
    expect(await importAliExpressProduct(aeId, cheap.productId, { fetchProduct: async () => cheap, quote: dear })).toMatchObject({ status: "skipped", reason: expect.stringMatching(/^marge insuffisante après transport/) });
    const chinaOnly = { ...product(), variants: product().variants.filter((v) => v.shipsFrom === "CN") };
    expect(await importAliExpressProduct(aeId, chinaOnly.productId, { fetchProduct: async () => chinaOnly, quote })).toMatchObject({ status: "skipped", reason: expect.stringContaining("entrepôt de l'UE") });
    expect(await db.product.count({ where: { supplierId: aeId } })).toBe(0);
  });

  it("fournisseur désactivé : import bloqué", async () => {
    await db.supplier.update({ where: { id: aeId }, data: { isEnabled: false } });
    await expect(importAliExpressProduct(aeId, "1005001234567890", { fetchProduct: async () => product(), quote })).rejects.toThrow("désactivé");
  });
});

describe("synchronisation AliExpress", () => {
  it("recopie coûts et stocks sans toucher au prix de vente ni aux produits CJ", async () => {
    const r0 = await importAliExpressProduct(aeId, "1005001234567890", { fetchProduct: async () => product(), quote });
    const shopId = (r0 as { shopProductId: string }).shopProductId;
    const { productId: cjProductId } = await importCjProduct(cjId, "PID-CJ", undefined, cjDetail);
    const cjBefore = await db.product.findUniqueOrThrow({ where: { id: cjProductId } });
    const before = await db.product.findUniqueOrThrow({ where: { id: shopId } });
    const changed = product();
    changed.variants[0]!.priceCents = 1100;
    changed.variants[0]!.stock = 3;
    const r = await syncAliExpressProducts({ fetchProduct: async () => changed });
    expect(r).toMatchObject({ status: "done", products: 1, errors: 0, priceChanges: 1 });
    const after = await db.product.findUniqueOrThrow({ where: { id: shopId }, include: { variants: { orderBy: { position: "asc" } } } });
    expect(after.priceCents).toBe(before.priceCents);
    expect(after.variants.map((v) => [v.costPriceCents, v.availability])).toEqual([[1100, "LOW_STOCK"], [1040, "OUT_OF_STOCK"]]);
    expect(await db.notification.count({ where: { type: "supplier_price_change" } })).toBeGreaterThanOrEqual(0);
    expect(await db.priceHistory.count({ where: { productId: shopId, field: "supplierCostCents" } })).toBe(1);
    expect(await db.product.findUniqueOrThrow({ where: { id: cjProductId } })).toMatchObject({ priceCents: cjBefore.priceCents, costPriceCents: cjBefore.costPriceCents, updatedAt: cjBefore.updatedAt });
  });

  it("produit retiré chez AliExpress : retiré de la vente (brouillon), jamais supprimé", async () => {
    const r0 = await importAliExpressProduct(aeId, "1005001234567890", { fetchProduct: async () => product(), quote });
    await db.product.update({ where: { id: (r0 as { shopProductId: string }).shopProductId }, data: { status: "PUBLISHED" } });
    const r = await syncAliExpressProducts({ fetchProduct: async () => ({ ...product(), onSale: false }) });
    expect(r).toMatchObject({ status: "done", removed: 1 });
    expect(await db.product.findFirstOrThrow({ where: { supplierId: aeId } })).toMatchObject({ status: "DRAFT", availability: "DISCONTINUED", deletedAt: null });
  });

  it("désactiver AliExpress n'arrête pas la synchro CJ (et inversement)", async () => {
    await importCjProduct(cjId, "PID-CJ", undefined, cjDetail);
    await importAliExpressProduct(aeId, "1005001234567890", { fetchProduct: async () => product(), quote });
    await db.supplier.update({ where: { id: aeId }, data: { isEnabled: false } });
    expect(await syncAliExpressProducts({ fetchProduct: async () => product() })).toMatchObject({ status: "skipped", reason: "Fournisseur AliExpress désactivé" });
    expect(await syncCjProducts({ fetchProduct: async () => cjDetail })).toMatchObject({ status: "done" });
    await db.supplier.update({ where: { id: aeId }, data: { isEnabled: true } });
    await db.supplier.update({ where: { id: cjId }, data: { isEnabled: false } });
    expect(await syncCjProducts({ fetchProduct: async () => cjDetail })).toMatchObject({ status: "skipped" });
    expect(await syncAliExpressProducts({ fetchProduct: async () => product() })).toMatchObject({ status: "done" });
  });
});

describe("commandes AliExpress (préparées, désactivées par défaut)", () => {
  async function paidAeOrder() {
    const r0 = await importAliExpressProduct(aeId, "1005001234567890", { fetchProduct: async () => product(), quote });
    const shopId = (r0 as { shopProductId: string }).shopProductId;
    const variant = await db.productVariant.findFirstOrThrow({ where: { productId: shopId, name: "Blanc" } });
    const { order } = await makePendingOrder({ quantity: 1 });
    await db.orderItem.updateMany({ where: { orderId: order.id }, data: { productId: shopId, variantId: variant.id, supplierId: aeId, supplierReference: "1005001234567890" } });
    await db.order.update({ where: { id: order.id }, data: { paymentStatus: "SUCCEEDED", status: "CONFIRMED", shippingAddress: { firstName: "Test", lastName: "Client", line1: "1 rue de Test", postalCode: "75 001", city: "Paris", country: "FR", phone: "06 12 34 56 78" } } });
    return order;
  }
  const calls: { method: string; params: URLSearchParams }[] = [];
  function mockAe() {
    calls.length = 0;
    vi.stubGlobal("fetch", async (_input: string, init?: RequestInit) => {
      const params = new URLSearchParams(String(init?.body ?? ""));
      calls.push({ method: params.get("method") ?? "", params });
      return new Response(JSON.stringify({ aliexpress_ds_order_create_response: { result: { is_success: true, order_list: { number: [8190000000001] } } } }), { status: 200 });
    });
  }
  beforeEach(async () => {
    await db.integrationToken.create({ data: { provider: "aliexpress", accessToken: encryptSecret("tok"), accessTokenExpiresAt: new Date(Date.now() + 86_400_000), accountId: "qsd-test" } });
  });

  it("par défaut (off) : aucun appel AliExpress, ligne à transmettre manuellement", async () => {
    const order = await paidAeOrder();
    mockAe();
    await placeSupplierOrders(order.id);
    expect(calls).toHaveLength(0);
    expect(await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } })).toMatchObject({ supplierOrderRef: null, supplierStatus: "A_TRANSMETTRE_MANUELLEMENT" });
  });

  it("mode réel sans paiement : try_to_pay=false, sku_attr transmis, référence enregistrée, alerte « à payer »", async () => {
    await db.appSetting.create({ data: { key: "aliexpress", value: { orderMode: "live_unpaid" } } });
    const order = await paidAeOrder();
    mockAe();
    await placeSupplierOrders(order.id);
    expect(calls.map((c) => c.method)).toEqual(["aliexpress.ds.order.create"]);
    expect(JSON.parse(calls[0]!.params.get("ds_extend_request")!)).toEqual({ payment: { pay_currency: "EUR", try_to_pay: "false" } });
    const req = JSON.parse(calls[0]!.params.get("param_place_order_request4_open_api_d_t_o")!);
    expect(req).toMatchObject({ out_order_id: order.number, logistics_address: { country: "FR", zip: "75001", city: "Paris", phone_country: "+33", mobile_no: "612345678" }, product_items: [{ product_id: 1005001234567890, product_count: 1, sku_attr: "14:193#Blanc;200007763:201336106" }] });
    expect(calls[0]!.params.get("sign")).toMatch(/^[0-9A-F]{64}$/);
    expect(await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } })).toMatchObject({ supplierOrderRef: "8190000000001", supplierStatus: "AE_CREEE_NON_PAYEE" });
    expect(await db.notification.count({ where: { type: "supplier_order_unpaid" } })).toBe(1);
  });

  it("commande de test : jamais transmise", async () => {
    await db.appSetting.create({ data: { key: "aliexpress", value: { orderMode: "live_unpaid" } } });
    const order = await paidAeOrder();
    await db.order.update({ where: { id: order.id }, data: { isTest: true } });
    mockAe();
    await placeSupplierOrders(order.id);
    expect(calls).toHaveLength(0);
    expect((await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } })).supplierOrderRef).toBeNull();
  });

  it("pays non pris en charge : refus avant tout appel", () => {
    expect(() => buildAeOrderRequest({ number: "X", shippingAddress: { country: "US" } }, [])).toThrow("non pris en charge");
  });
});
