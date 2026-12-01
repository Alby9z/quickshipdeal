/**
 * Chaîne fournisseur → livraison (scénarios C et D), API CJ SIMULÉE (fetch remplacé, aucun appel réseau,
 * aucune commande ni paiement réel) : numéro de suivi récupéré, expédition créée, e-mails client,
 * statuts synchronisés jusqu'à « livrée », alertes quand une étape bloque.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { syncCjTracking, mapCjTrackingStatus } from "@/modules/suppliers/cj-tracking";
import { operationalAlerts } from "@/modules/maintenance/service";
import { handleStripeEvent } from "@/modules/payments/webhook";
import { checkoutCompletedEvent, makePendingOrder, resetDb } from "./helpers";

process.env.CJ_API_KEY = "CJ0000000@api@test-key";
const ok = (data: unknown) => new Response(JSON.stringify({ code: 200, result: true, message: "Success", data }), { status: 200 });
let cj: { orderStatus: string; trackNumber: string | null; trackingStatus: string; deliveryTime?: string } = { orderStatus: "UNSHIPPED", trackNumber: null, trackingStatus: "" };

function mockCj() {
  vi.stubGlobal("fetch", async (input: URL | string) => {
    const url = new URL(String(input));
    const path = url.pathname.replace("/api2.0/v1", "");
    if (path.endsWith("/getAccessToken")) return ok({ accessToken: "tok", accessTokenExpiryDate: new Date(Date.now() + 86_400_000).toISOString() });
    if (path === "/shopping/order/getOrderDetail") return ok({ orderId: url.searchParams.get("orderId"), orderStatus: cj.orderStatus, trackNumber: cj.trackNumber, logisticName: "CJPacket Ordinary" });
    if (path === "/logistic/trackInfo") return ok([{ trackingNumber: url.searchParams.get("trackNumber"), trackingStatus: cj.trackingStatus, deliveryTime: cj.deliveryTime ?? null }]);
    return ok(null);
  });
}

async function forwardedOrder() {
  const { order } = await makePendingOrder();
  await handleStripeEvent(checkoutCompletedEvent(order, `evt_${order.id}`));
  const supplier = await db.supplier.create({ data: { name: "CJ", type: "CJDROPSHIPPING", isEnabled: true } });
  await db.orderItem.updateMany({ where: { orderId: order.id }, data: { supplierId: supplier.id, supplierOrderRef: "CJ-ORDER-42", supplierStatus: "CJ_CREATED" } });
  await db.order.update({ where: { id: order.id }, data: { status: "SUPPLIER_ORDERED" } });
  return order;
}

beforeEach(async () => {
  await resetDb();
  cj = { orderStatus: "UNSHIPPED", trackNumber: null, trackingStatus: "" };
  mockCj();
});
afterEach(() => vi.unstubAllGlobals());

describe("suivi CJ → boutique → client", () => {
  it("pas encore expédiée chez CJ : rien n'est inventé", async () => {
    const o = await forwardedOrder();
    const r = await syncCjTracking();
    expect(r.shipped).toBe(0);
    expect(await db.shipment.count({ where: { orderId: o.id } })).toBe(0);
    expect((await db.orderItem.findFirstOrThrow({ where: { orderId: o.id } })).supplierStatus).toBe("CJ_UNSHIPPED");
  });

  it("expédition CJ → expédition boutique + e-mail numéro de suivi, puis transit et livraison", async () => {
    const o = await forwardedOrder();
    cj = { orderStatus: "SHIPPED", trackNumber: "CJPKL7000123456", trackingStatus: "" };
    expect((await syncCjTracking()).shipped).toBe(1);
    const s = await db.shipment.findFirstOrThrow({ where: { orderId: o.id } });
    expect(s.trackingNumber).toBe("CJPKL7000123456");
    expect(s.source).toBe("cj");
    expect(s.trackingUrl).toContain("17track");
    expect((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("SHIPPED");
    expect(await db.emailLog.count({ where: { type: "order_shipped", relatedOrderId: o.id } })).toBe(1);
    // Relance : pas de doublon d'expédition.
    expect((await syncCjTracking()).shipped).toBe(0);
    expect(await db.shipment.count({ where: { orderId: o.id } })).toBe(1);

    cj.trackingStatus = "In transit";
    await syncCjTracking();
    expect((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("IN_TRANSIT");
    expect(await db.emailLog.count({ where: { type: "tracking_update", relatedOrderId: o.id } })).toBe(1);

    cj.trackingStatus = "Delivered";
    cj.deliveryTime = "2026-12-10T10:00:00Z";
    await syncCjTracking();
    const delivered = await db.order.findUniqueOrThrow({ where: { id: o.id }, include: { shipments: true } });
    expect(delivered.status).toBe("DELIVERED");
    expect(delivered.shipments[0]!.deliveredAt?.toISOString()).toBe("2026-12-10T10:00:00.000Z");
    expect(await db.emailLog.count({ where: { type: "order_delivered", relatedOrderId: o.id } })).toBe(1);
  });

  it("commande annulée par CJ → alerte admin", async () => {
    await forwardedOrder();
    cj.orderStatus = "CANCELLED";
    await syncCjTracking();
    expect(await db.notification.count({ where: { type: "supplier_order_cancelled" } })).toBe(1);
  });

  it("statuts transporteur : correspondance prudente", () => {
    expect(mapCjTrackingStatus("Delivered")).toBe("DELIVERED");
    expect(mapCjTrackingStatus("Out for delivery")).toBe("OUT_FOR_DELIVERY");
    expect(mapCjTrackingStatus("Delivery failed - attempt")).toBe("FAILED");
    expect(mapCjTrackingStatus("Returned to sender")).toBe("RETURNED");
    expect(mapCjTrackingStatus("In Transit")).toBe("IN_TRANSIT");
    expect(mapCjTrackingStatus("")).toBeNull();
    expect(mapCjTrackingStatus("Information received ???")).toBeNull();
  });
});

describe("alertes opérationnelles (aucune étape bloquée en silence)", () => {
  it("payée non transmise > 24 h, colis sans nouvelles 10 j, colis perdu 30 j, une seule alerte par jour", async () => {
    const day = 86_400_000;
    const { order: a } = await makePendingOrder();
    await handleStripeEvent(checkoutCompletedEvent(a, `evt_a_${a.id}`));
    await db.order.update({ where: { id: a.id }, data: { paidAt: new Date(Date.now() - 2 * day) } });

    const { order: b } = await makePendingOrder();
    await db.order.update({ where: { id: b.id }, data: { status: "SHIPPED", paymentStatus: "SUCCEEDED" } });
    await db.shipment.create({ data: { orderId: b.id, trackingNumber: "LATE1", status: "IN_TRANSIT", shippedAt: new Date(Date.now() - 12 * day), lastEventAt: new Date(Date.now() - 11 * day) } });

    const { order: c } = await makePendingOrder();
    await db.order.update({ where: { id: c.id }, data: { status: "IN_TRANSIT", paymentStatus: "SUCCEEDED" } });
    await db.shipment.create({ data: { orderId: c.id, trackingNumber: "LOST1", status: "IN_TRANSIT", shippedAt: new Date(Date.now() - 31 * day), lastEventAt: new Date(Date.now() - 2 * day) } });

    expect(await operationalAlerts()).toBe(3);
    expect(await db.notification.count({ where: { type: "order_not_forwarded" } })).toBe(1);
    expect(await db.notification.count({ where: { type: "parcel_late" } })).toBe(1);
    expect(await db.notification.count({ where: { type: "parcel_lost" } })).toBe(1);
    expect(await operationalAlerts()).toBe(0); // pas de spam
  });
});
