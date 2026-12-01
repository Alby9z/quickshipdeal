/**
 * Après-vente : demandes typées, règles de recevabilité, transitions, historique, fil de messages,
 * cloisonnement entre clients et lien avec le remboursement confirmé par Stripe (simulé, aucun appel réel).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createReturnRequest, updateReturnStatus, addReturnMessage } from "@/modules/returns/service";
import { handleStripeEvent } from "@/modules/payments/webhook";
import { resetDb, makePendingOrder, checkoutCompletedEvent, makeStaff } from "./helpers";

async function paidOrderFor(userId: string, status: "CONFIRMED" | "DELIVERED" | "SHIPPED" = "DELIVERED") {
  const { order } = await makePendingOrder();
  await db.order.update({ where: { id: order.id }, data: { userId } });
  await handleStripeEvent(checkoutCompletedEvent(order, `evt_paid_${order.id}`));
  if (status !== "CONFIRMED") {
    await db.order.update({ where: { id: order.id }, data: { status } });
    if (status === "DELIVERED") await db.shipment.create({ data: { orderId: order.id, trackingNumber: "TRK1", status: "DELIVERED", deliveredAt: new Date() } });
  }
  return db.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true } });
}

const user = (email: string) => db.user.create({ data: { email, name: email.split("@")[0]!, emailVerified: true } });

describe("après-vente", () => {
  beforeEach(resetDb);

  it("rétractation : demande créée, historique, alerte admin, e-mail client, commande en RETURN_REQUESTED", async () => {
    const u = await user("a@example.test");
    const o = await paidOrderFor(u.id);
    const r = await createReturnRequest({ userId: u.id, orderId: o.id, type: "WITHDRAWAL", items: [{ orderItemId: o.items[0]!.id, quantity: 1 }] });
    expect(r.status).toBe("REQUESTED");
    expect(r.isWithdrawal).toBe(true);
    expect(await db.returnEvent.count({ where: { returnRequestId: r.id, toStatus: "REQUESTED" } })).toBe(1);
    expect(await db.notification.count({ where: { type: "return_request" } })).toBe(1);
    expect(await db.emailLog.count({ where: { type: "return_received" } })).toBe(1);
    expect((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("RETURN_REQUESTED");
  });

  it("refuse une demande sur la commande d'un autre client (même message que commande inexistante)", async () => {
    const a = await user("a@example.test");
    const b = await user("b@example.test");
    const o = await paidOrderFor(a.id);
    await expect(createReturnRequest({ userId: b.id, orderId: o.id, type: "WITHDRAWAL", items: [{ orderItemId: o.items[0]!.id, quantity: 1 }] })).rejects.toThrow("Commande introuvable");
  });

  it("un client ne peut pas écrire dans la demande d'un autre", async () => {
    const a = await user("a@example.test");
    const b = await user("b@example.test");
    const o = await paidOrderFor(a.id);
    const r = await createReturnRequest({ userId: a.id, orderId: o.id, type: "DAMAGED", details: "Carton écrasé, produit cassé", items: [{ orderItemId: o.items[0]!.id, quantity: 1 }] });
    await expect(addReturnMessage({ returnNumber: r.number, authorId: b.id, message: "intrusion", fromStaff: false })).rejects.toThrow("introuvable");
  });

  it("recevabilité : annulation avant expédition seulement ; produit endommagé après livraison et avec description", async () => {
    const u = await user("c@example.test");
    const confirmed = await paidOrderFor(u.id, "CONFIRMED");
    await expect(createReturnRequest({ userId: u.id, orderId: confirmed.id, type: "DAMAGED", details: "cassé à réception", items: [] })).rejects.toThrow("livrée");
    const c = await createReturnRequest({ userId: u.id, orderId: confirmed.id, type: "CANCELLATION", items: [] });
    expect((c.items as unknown[]).length).toBe(confirmed.items.length); // toute la commande
    await expect(createReturnRequest({ userId: u.id, orderId: confirmed.id, type: "CANCELLATION", items: [] })).rejects.toThrow("déjà en cours");

    const delivered = await paidOrderFor(u.id);
    await expect(createReturnRequest({ userId: u.id, orderId: delivered.id, type: "CANCELLATION", items: [] })).rejects.toThrow("expédiée");
    await expect(createReturnRequest({ userId: u.id, orderId: delivered.id, type: "DAMAGED", items: [{ orderItemId: delivered.items[0]!.id, quantity: 1 }] })).rejects.toThrow("Décrivez");
  });

  it("rétractation hors délai refusée (14 jours après livraison)", async () => {
    const u = await user("d@example.test");
    const o = await paidOrderFor(u.id);
    await db.shipment.updateMany({ where: { orderId: o.id }, data: { deliveredAt: new Date(Date.now() - 20 * 24 * 3600 * 1000) } });
    await expect(createReturnRequest({ userId: u.id, orderId: o.id, type: "WITHDRAWAL", items: [{ orderItemId: o.items[0]!.id, quantity: 1 }] })).rejects.toThrow("délai de rétractation");
  });

  it("traitement admin : transitions contrôlées, refus motivé, notes internes invisibles, e-mails client", async () => {
    const u = await user("e@example.test");
    const staff = await makeStaff();
    const o = await paidOrderFor(u.id);
    const r = await createReturnRequest({ userId: u.id, orderId: o.id, type: "NOT_AS_DESCRIBED", details: "Couleur différente de la photo", items: [{ orderItemId: o.items[0]!.id, quantity: 1 }] });
    await updateReturnStatus({ id: r.id, status: "IN_REVIEW", actorId: staff.id, internalNote: "Vérifier photos fournisseur" });
    await expect(updateReturnStatus({ id: r.id, status: "REJECTED", actorId: staff.id })).rejects.toThrow("motivé");
    await updateReturnStatus({ id: r.id, status: "APPROVED", actorId: staff.id, message: "Retour accepté. Adresse de retour : …" });
    await expect(updateReturnStatus({ id: r.id, status: "REQUESTED", actorId: staff.id })).rejects.toThrow("non autorisé");
    await updateReturnStatus({ id: r.id, status: "RECEIVED", actorId: staff.id });
    expect((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("RETURN_RECEIVED");
    await addReturnMessage({ returnNumber: r.number, authorId: u.id, message: "Merci, j'attends le remboursement", fromStaff: false });
    const events = await db.returnEvent.findMany({ where: { returnRequestId: r.id }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => e.toStatus).filter(Boolean)).toEqual(["REQUESTED", "IN_REVIEW", "APPROVED", "RECEIVED"]);
    expect(events.filter((e) => e.isInternal)).toHaveLength(1);
    expect(await db.emailLog.count({ where: { type: "return_update", to: o.email } })).toBe(3);
    expect(await db.notification.count({ where: { type: "return_message" } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "return.status", entityId: r.id } })).toBe(3);
  });

  it("remboursement confirmé par Stripe (webhook simulé) → demande « Remboursée », avoir et e-mail", async () => {
    const u = await user("f@example.test");
    const staff = await makeStaff();
    const o = await paidOrderFor(u.id);
    const r = await createReturnRequest({ userId: u.id, orderId: o.id, type: "WITHDRAWAL", items: [{ orderItemId: o.items[0]!.id, quantity: 1 }] });
    await updateReturnStatus({ id: r.id, status: "APPROVED", actorId: staff.id, message: "OK" });
    // Simulation : remboursement local en attente, puis événement Stripe refund.updated (aucun appel à Stripe).
    const refund = await db.refund.create({ data: { orderId: o.id, amountCents: 1000, status: "PENDING", returnRequestId: r.id, requestedById: staff.id } });
    await handleStripeEvent({
      id: "evt_refund_sim", type: "refund.updated", object: "event", api_version: "2024-06-20", created: 0, livemode: false, pending_webhooks: 0, request: null,
      data: { object: { id: "re_sim_1", object: "refund", amount: 1000, status: "succeeded", payment_intent: o.stripePaymentIntentId, metadata: { refundId: refund.id } } },
    } as never);
    const after = await db.returnRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect(after.status).toBe("REFUNDED");
    const ord = await db.order.findUniqueOrThrow({ where: { id: o.id } });
    expect(ord.paymentStatus).toBe("PARTIALLY_REFUNDED");
    expect(ord.refundedCents).toBe(1000);
    expect(await db.emailLog.count({ where: { type: "refund_confirmed" } })).toBe(1);
    // Rejeu du même événement : aucun double traitement.
    const again = await handleStripeEvent({ id: "evt_refund_sim", type: "refund.updated", data: { object: {} } } as never);
    expect(again.duplicate).toBe(true);
  });
});
