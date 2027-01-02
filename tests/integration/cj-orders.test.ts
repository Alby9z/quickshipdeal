import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { makePendingOrder, resetDb } from "./helpers";
import { importCjProduct } from "@/modules/suppliers/cj-import";
import { forwardPaidCjOrders, placeSupplierOrders } from "@/modules/suppliers/service";
import type { CjProductDetail } from "@/integrations/cj/catalog";

// Clé factice : aucun appel réseau réel, fetch est simulé. Aucun achat ni paiement chez CJ.
process.env.CJ_API_KEY = "CJ0000000@api@test-key";

const detail: CjProductDetail = {
  pid: "PID-1", name: "Dog Bed Test", sku: "CJTEST001", description: null, images: [], categoryId: null, weightGrams: 450, priceUsdCents: 1000,
  variants: [{ vid: "V1", sku: "CJTEST001-S", name: "Small", image: null, priceUsdCents: 1000, weightGrams: 400, options: { Size: "S" }, inventory: 50 }],
  raw: {},
};

type Call = { path: string; body: Record<string, unknown> | undefined };
let calls: Call[] = [];
const ok = (data: unknown) => new Response(JSON.stringify({ code: 200, result: true, message: "Success", data }), { status: 200 });

function mockCj() {
  vi.stubGlobal("fetch", async (input: URL | string, init?: RequestInit) => {
    const path = new URL(String(input)).pathname.replace("/api2.0/v1", "");
    calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (path.endsWith("/getAccessToken")) return ok({ accessToken: "tok", accessTokenExpiryDate: new Date(Date.now() + 86_400_000).toISOString() });
    if (path === "/logistic/freightCalculate") return ok([{ logisticName: "Express", logisticPrice: 9 }, { logisticName: "CJPacket", logisticPrice: 4 }]);
    if (path === "/shopping/order/createOrderV2") return ok({ orderId: "CJ-ORDER-1", orderStatus: "CREATED" });
    return ok(null);
  });
}

let supplierId = "";
async function paidCjOrder() {
  const { order } = await makePendingOrder({ quantity: 2 });
  const { productId } = await importCjProduct(supplierId, "PID-1", undefined, detail);
  // Une seule variante CJ : le produit boutique est simple (pas de variante boutique).
  const variant = await db.productVariant.findFirst({ where: { productId } });
  await db.orderItem.updateMany({ where: { orderId: order.id }, data: { productId, variantId: variant?.id ?? null, supplierId, supplierReference: "PID-1" } });
  await db.order.update({ where: { id: order.id }, data: { paymentStatus: "SUCCEEDED", status: "CONFIRMED" } });
  return order;
}

beforeEach(async () => {
  await resetDb();
  calls = [];
  supplierId = (await db.supplier.create({ data: { name: "CJ", type: "CJDROPSHIPPING", isEnabled: true, marginRuleType: "percent", marginRuleValue: 10000 } })).id;
  await db.appSetting.create({ data: { key: "tax", value: { vatMode: "FRANCHISE", defaultVatRateBps: 2000 } } });
});
afterEach(() => vi.unstubAllGlobals());

const setMode = (orderMode: string) => db.appSetting.upsert({ where: { key: "cj" }, create: { key: "cj", value: { usdToEurRate: 0.9, orderMode } }, update: { value: { usdToEurRate: 0.9, orderMode } } });

describe("transmission des commandes à CJ", () => {
  it("désactivée par défaut : aucun appel à CJ, ligne à transmettre manuellement", async () => {
    await setMode("off");
    const order = await paidCjOrder();
    mockCj();
    await placeSupplierOrders(order.id);
    expect(calls).toHaveLength(0);
    const item = await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    expect(item).toMatchObject({ supplierOrderRef: null, supplierStatus: "A_TRANSMETTRE_MANUELLEMENT" });
  });

  it("bac à sable : commande CJ de test (isSandbox=1, sans paiement), la ligne reste à transmettre", async () => {
    await setMode("sandbox");
    const order = await paidCjOrder();
    mockCj();
    await placeSupplierOrders(order.id);
    const create = calls.find((c) => c.path === "/shopping/order/createOrderV2");
    expect(create?.body).toMatchObject({ orderNumber: order.number, isSandbox: 1, payType: 3, logisticName: "CJPacket", shippingCountryCode: "FR", products: [{ vid: "V1", quantity: 2 }] });
    const item = await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    expect(item.supplierOrderRef).toBeNull();
    expect(item.supplierStatus).toContain("bac à sable CJ-ORDER-1");
  });

  it("mode réel : commande créée sans paiement (payType=3), référence enregistrée, alerte « à payer »", async () => {
    await setMode("live_unpaid");
    const order = await paidCjOrder();
    mockCj();
    await placeSupplierOrders(order.id);
    expect(calls.find((c) => c.path === "/shopping/order/createOrderV2")?.body).toMatchObject({ isSandbox: 0, payType: 3 });
    const item = await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    expect(item.supplierOrderRef).toBe("CJ-ORDER-1");
    expect(await db.notification.count({ where: { type: "supplier_order_unpaid" } })).toBe(1);
    // Relancer ne recrée pas la commande chez CJ.
    calls = [];
    await placeSupplierOrders(order.id);
    expect(calls.filter((c) => c.path === "/shopping/order/createOrderV2")).toHaveLength(0);
  });

  it("commande de test : jamais de vraie commande CJ, même en mode réel", async () => {
    await setMode("live_unpaid");
    const order = await paidCjOrder();
    await db.order.update({ where: { id: order.id }, data: { isTest: true } });
    mockCj();
    await placeSupplierOrders(order.id);
    expect(calls.filter((c) => c.path === "/shopping/order/createOrderV2")).toHaveLength(0);
    const item = await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    expect(item).toMatchObject({ supplierOrderRef: null, supplierStatus: "A_TRANSMETTRE_MANUELLEMENT" });
  });

  it("si CJ refuse, rien n'est inventé : ligne manuelle et alerte d'erreur", async () => {
    await setMode("live_unpaid");
    const order = await paidCjOrder();
    vi.stubGlobal("fetch", async (input: URL | string) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith("/getAccessToken")) return ok({ accessToken: "tok", accessTokenExpiryDate: new Date(Date.now() + 86_400_000).toISOString() });
      return new Response(JSON.stringify({ code: 1603001, result: false, message: "Insufficient stock", data: null }), { status: 200 });
    });
    await placeSupplierOrders(order.id);
    const item = await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    expect(item).toMatchObject({ supplierOrderRef: null, supplierStatus: "A_TRANSMETTRE_MANUELLEMENT" });
    expect(await db.notification.count({ where: { type: "supplier_order_failed" } })).toBe(1);
  });

  it("deux exécutions simultanées ne transmettent qu'une seule commande à CJ", async () => {
    await setMode("live_unpaid");
    const order = await paidCjOrder();
    mockCj();
    await Promise.all([placeSupplierOrders(order.id), placeSupplierOrders(order.id), placeSupplierOrders(order.id)]);
    expect(calls.filter((c) => c.path === "/shopping/order/createOrderV2")).toHaveLength(1);
    const item = await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    expect(item.supplierOrderRef).toBe("CJ-ORDER-1");
  });

  it("sans réponse de CJ (délai), jamais de nouvelle tentative automatique : à vérifier sur MyCJ", async () => {
    await setMode("live_unpaid");
    const order = await paidCjOrder();
    vi.stubGlobal("fetch", async (input: URL | string) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith("/getAccessToken")) return ok({ accessToken: "tok", accessTokenExpiryDate: new Date(Date.now() + 86_400_000).toISOString() });
      if (path.endsWith("/freightCalculate")) return ok([{ logisticName: "CJPacket", logisticPrice: 4 }]);
      throw new TypeError("fetch failed");
    });
    await placeSupplierOrders(order.id);
    const item = await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    expect(item.supplierStatus).toBe("CJ_A_VERIFIER_SUR_MYCJ");
    mockCj();
    calls = [];
    await placeSupplierOrders(order.id);
    expect(calls.filter((c) => c.path === "/shopping/order/createOrderV2")).toHaveLength(0);
  });

  describe("envoi automatique par la maintenance", () => {
    const since = new Date(Date.now() - 3_600_000);
    const activate = (orderMode: string, orderModeSince: string | null = since.toISOString()) => db.appSetting.upsert({ where: { key: "cj" }, create: { key: "cj", value: { usdToEurRate: 0.9, orderMode, orderModeSince } }, update: { value: { usdToEurRate: 0.9, orderMode, orderModeSince } } });
    const created = () => calls.filter((c) => c.path === "/shopping/order/createOrderV2");

    it("transmet une seule fois une commande payée après l'activation", async () => {
      await activate("live_unpaid");
      const order = await paidCjOrder();
      await db.order.update({ where: { id: order.id }, data: { paidAt: new Date() } });
      mockCj();
      expect(await forwardPaidCjOrders()).toEqual({ skipped: false, orders: 1 });
      expect(await forwardPaidCjOrders()).toEqual({ skipped: false, orders: 0 });
      expect(created()).toHaveLength(1);
      expect(created()[0]!.body).toMatchObject({ payType: 3, isSandbox: 0, iossType: 3, iossNumber: "CJ-IOSS" });
    });

    it("au-delà de 150 € : rien n'est envoyé à CJ, l'administrateur traite à la main", async () => {
      await activate("live_unpaid");
      const order = await paidCjOrder();
      await db.order.update({ where: { id: order.id }, data: { paidAt: new Date(), subtotalCents: 15_001 } });
      mockCj();
      await forwardPaidCjOrders();
      expect(created()).toHaveLength(0);
      expect((await db.orderItem.findFirstOrThrow({ where: { orderId: order.id } })).supplierStatus).toBe("A_TRANSMETTRE_MANUELLEMENT");
    });

    it("n'envoie ni les anciennes commandes, ni les commandes de test, ni rien si c'est désactivé", async () => {
      await activate("live_unpaid");
      const order = await paidCjOrder();
      mockCj();
      await db.order.update({ where: { id: order.id }, data: { paidAt: new Date(since.getTime() - 60_000) } });
      expect(await forwardPaidCjOrders()).toMatchObject({ orders: 0 });
      await db.order.update({ where: { id: order.id }, data: { paidAt: new Date(), isTest: true } });
      expect(await forwardPaidCjOrders()).toMatchObject({ orders: 0 });
      await activate("live_unpaid", null);
      await db.order.update({ where: { id: order.id }, data: { isTest: false } });
      expect(await forwardPaidCjOrders()).toMatchObject({ skipped: true });
      await activate("off");
      expect(await forwardPaidCjOrders()).toMatchObject({ skipped: true });
      await activate("sandbox");
      expect(await forwardPaidCjOrders()).toMatchObject({ orders: 0 }); // une vraie commande ne part pas au bac à sable
      expect(created()).toHaveLength(0);
    });
  });
});
