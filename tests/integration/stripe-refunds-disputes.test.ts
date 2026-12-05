import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { handleStripeEvent } from "@/modules/payments/webhook";
import { resetDb, makePendingOrder, checkoutCompletedEvent } from "./helpers";

let seq = 0;
const evt = (type: string, object: Record<string, unknown>) =>
  ({ id: `evt_${type}_${++seq}_${Date.now()}`, type, object: "event", api_version: "2024-06-20", created: Math.floor(Date.now() / 1000), livemode: true, pending_webhooks: 0, request: null, data: { object } }) as never;

const refundObj = (id: string, pi: string, amount: number, status = "succeeded") => ({ id, object: "refund", amount, currency: "eur", payment_intent: pi, status, metadata: {} });
const chargeRefunded = (pi: string, refunds: ReturnType<typeof refundObj>[]) => evt("charge.refunded", { id: `ch_${pi}`, object: "charge", payment_intent: pi, refunds: { object: "list", data: refunds } });
const dispute = (type: string, pi: string, status: string) => evt(type, { id: `dp_${pi}`, object: "dispute", payment_intent: pi, status, reason: "fraudulent", amount: 100 });

async function paidOrder() {
  const { order } = await makePendingOrder({ quantity: 1 });
  await handleStripeEvent(checkoutCompletedEvent(order, `evt_paid_${order.id}`));
  return { order: await db.order.findUniqueOrThrow({ where: { id: order.id } }), pi: `pi_test_${order.id}` };
}

/** Exécute un événement ; une erreur = réponse 500 de la route (Stripe réessaie). */
async function deliver(e: never) {
  try {
    return { ok: true as const, ...(await handleStripeEvent(e)) };
  } catch (err) {
    return { ok: false as const, err };
  }
}

describe("webhook Stripe : remboursements (P2)", () => {
  beforeEach(resetDb);

  it("remboursement fait depuis Stripe : refund.created puis charge.refunded = comptabilisé une seule fois", async () => {
    const { order, pi } = await paidOrder();
    const r = refundObj("re_dash_1", pi, 500);
    await handleStripeEvent(evt("refund.created", r));
    await handleStripeEvent(chargeRefunded(pi, [r]));
    await handleStripeEvent(evt("refund.updated", r));
    const o = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { refunds: true, invoices: true, payments: true } });
    expect(o.refundedCents).toBe(500);
    expect(o.paymentStatus).toBe("PARTIALLY_REFUNDED");
    expect(o.payments[0]?.status).toBe("PARTIALLY_REFUNDED");
    expect(o.refunds).toHaveLength(1);
    expect(o.refunds[0]?.status).toBe("SUCCEEDED");
    expect(o.invoices.filter((i) => i.totalCents < 0)).toHaveLength(1); // un seul avoir
    expect(await db.emailLog.count({ where: { relatedOrderId: order.id, type: "refund_confirmed" } })).toBe(1);
  });

  it("deux événements concurrents sur le même remboursement : jamais compté deux fois, et jamais perdu", async () => {
    const { order, pi } = await paidOrder();
    const r = refundObj("re_race_1", pi, order.totalCents);
    const e1 = evt("refund.created", r);
    const e2 = chargeRefunded(pi, [r]);
    const results = await Promise.all([deliver(e1), deliver(e2)]);
    // Un événement en échec n'est PAS marqué comme traité : Stripe le renverra et il passera.
    for (const [i, res] of results.entries()) {
      if (!res.ok) {
        const e = [e1, e2][i] as unknown as { id: string };
        expect(await db.processedWebhookEvent.findUnique({ where: { id: e.id } })).toBeNull();
        const retry = await handleStripeEvent([e1, e2][i]!);
        expect(retry.duplicate).toBe(false);
      } else {
        expect(res.duplicate).toBe(false);
      }
    }
    const o = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { refunds: true, invoices: true } });
    expect(o.refundedCents).toBe(order.totalCents);
    expect(o.paymentStatus).toBe("REFUNDED");
    expect(o.refunds).toHaveLength(1);
    expect(o.invoices.filter((i) => i.totalCents < 0)).toHaveLength(1);
  });

  it("deux remboursements partiels différents en même temps : les montants s'additionnent", async () => {
    const { order, pi } = await paidOrder();
    await Promise.all([deliver(evt("refund.created", refundObj("re_a", pi, 300))), deliver(evt("refund.created", refundObj("re_b", pi, 400)))]);
    // Rejoue ce qui aurait été renvoyé par Stripe (idempotent).
    await deliver(evt("refund.updated", refundObj("re_a", pi, 300)));
    await deliver(evt("refund.updated", refundObj("re_b", pi, 400)));
    const o = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(o.refundedCents).toBe(700);
    expect(o.paymentStatus).toBe("PARTIALLY_REFUNDED");
  });

  it("un événement réellement rejoué (même identifiant) reste signalé comme doublon", async () => {
    const { pi } = await paidOrder();
    const e = evt("refund.created", refundObj("re_replay", pi, 200));
    expect((await handleStripeEvent(e)).duplicate).toBe(false);
    expect((await handleStripeEvent(e)).duplicate).toBe(true);
  });

  it("un remboursement déjà comptabilisé n'est pas annulé par un statut « failed » tardif : alerte admin", async () => {
    const { order, pi } = await paidOrder();
    await handleStripeEvent(evt("refund.created", refundObj("re_late", pi, 250)));
    await handleStripeEvent(evt("refund.updated", refundObj("re_late", pi, 250, "failed")));
    const o = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { refunds: true } });
    expect(o.refundedCents).toBe(250);
    expect(o.refunds[0]?.status).toBe("SUCCEEDED");
    expect(await db.notification.count({ where: { type: "refund_failed_after_success" } })).toBeGreaterThan(0);
  });
});

describe("webhook Stripe : litiges (P3)", () => {
  beforeEach(resetDb);

  it("ouverture puis clôture gagnée : commande ET paiement reviennent à « payé »", async () => {
    const { order, pi } = await paidOrder();
    await handleStripeEvent(dispute("charge.dispute.created", pi, "needs_response"));
    let o = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { payments: true } });
    expect(o.paymentStatus).toBe("DISPUTED");
    expect(o.payments[0]?.status).toBe("DISPUTED");
    await handleStripeEvent(dispute("charge.dispute.closed", pi, "won"));
    o = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { payments: true } });
    expect(o.paymentStatus).toBe("SUCCEEDED");
    expect(o.payments[0]?.status).toBe("SUCCEEDED");
    expect(o.payments[0]?.disputeStatus).toBe("won");
  });

  it("litige gagné après un remboursement partiel : « remboursé en partie », pas « payé »", async () => {
    const { order, pi } = await paidOrder();
    await handleStripeEvent(evt("refund.created", refundObj("re_before_dispute", pi, 300)));
    await handleStripeEvent(dispute("charge.dispute.created", pi, "needs_response"));
    await handleStripeEvent(dispute("charge.dispute.closed", pi, "won"));
    const o = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { payments: true } });
    expect(o.paymentStatus).toBe("PARTIALLY_REFUNDED");
    expect(o.payments[0]?.status).toBe("PARTIALLY_REFUNDED");
  });

  it("litige perdu : reste DISPUTED des deux côtés, avec alerte", async () => {
    const { order, pi } = await paidOrder();
    await handleStripeEvent(dispute("charge.dispute.created", pi, "needs_response"));
    await handleStripeEvent(dispute("charge.dispute.updated", pi, "under_review"));
    await handleStripeEvent(dispute("charge.dispute.closed", pi, "lost"));
    const o = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { payments: true } });
    expect(o.paymentStatus).toBe("DISPUTED");
    expect(o.payments[0]?.status).toBe("DISPUTED");
    expect(o.payments[0]?.disputeStatus).toBe("lost");
    expect(await db.notification.count({ where: { type: "dispute" } })).toBe(2); // ouverture + clôture, pas la mise à jour
  });
});
