import type Stripe from "stripe";
import type { Prisma } from "@prisma/client";
import { db, type Tx } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import { notifyAdmins } from "@/modules/audit/service";
import { sendEmail } from "@/modules/emails/service";
import { enqueue, QUEUES } from "@/jobs/queues";
import { getSetting } from "@/modules/settings/service";
import { orderSummaryForEmail, transitionOrder } from "@/modules/orders/service";
import { releaseOrder } from "@/modules/checkout/release";
import { createInvoiceForOrder } from "@/modules/orders/invoice";
import { markReturnRefunded } from "@/modules/returns/service";

type AfterCommit = (() => Promise<unknown>)[];

/**
 * Traitement idempotent d'un événement Stripe déjà vérifié (signature contrôlée par la route).
 * Un événement déjà traité est ignoré grâce à ProcessedWebhookEvent (clé primaire = event.id).
 */
/** Événement déjà enregistré dans ProcessedWebhookEvent : c'est le seul cas de « doublon ». */
class DuplicateEventError extends Error {}

const isUniqueViolation = (e: unknown) => (e as { code?: string } | null)?.code === "P2002";

export async function handleStripeEvent(event: Stripe.Event): Promise<{ duplicate: boolean }> {
  const after: AfterCommit = [];
  try {
    await db.$transaction(
      async (tx) => {
        try {
          await tx.processedWebhookEvent.create({ data: { id: event.id, provider: "stripe", type: event.type } });
        } catch (e) {
          if (isUniqueViolation(e)) throw new DuplicateEventError(event.id);
          throw e;
        }
        await dispatch(tx, event, after);
      },
      { timeout: 20_000 },
    );
  } catch (e) {
    if (e instanceof DuplicateEventError) return { duplicate: true };
    // Toute autre erreur, y compris une violation d'unicité pendant le traitement (deux événements
    // concurrents sur le même remboursement, par exemple) : la transaction est annulée et la route
    // répond 500, donc Stripe réessaiera. Elle n'est plus prise pour un doublon (l'événement était perdu).
    throw e;
  }
  for (const fn of after) {
    try {
      await fn();
    } catch (err) {
      logger.error({ err, eventId: event.id }, "Action post-webhook en échec");
    }
  }
  return { duplicate: false };
}

async function dispatch(tx: Tx, event: Stripe.Event, after: AfterCommit) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.payment_status === "paid") await markOrderPaid(tx, s, after, event.livemode);
      break;
    }
    case "checkout.session.async_payment_failed": {
      const s = event.data.object as Stripe.Checkout.Session;
      await markPaymentFailed(tx, s.metadata?.orderId, null, "Paiement différé refusé", after);
      break;
    }
    case "checkout.session.expired": {
      const s = event.data.object as Stripe.Checkout.Session;
      const orderId = s.metadata?.orderId;
      if (orderId) after.push(() => releaseOrder(orderId, "Session de paiement expirée"));
      break;
    }
    case "payment_intent.payment_failed": {
      const pi = event.data.object as Stripe.PaymentIntent;
      await markPaymentFailed(tx, pi.metadata?.orderId, pi.last_payment_error?.code ?? null, pi.last_payment_error?.message ?? "Paiement refusé", after);
      break;
    }
    case "charge.refunded":
    case "refund.created":
    case "refund.updated": {
      const refunds: Stripe.Refund[] =
        event.type === "charge.refunded" ? ((event.data.object as Stripe.Charge).refunds?.data ?? []) : [event.data.object as Stripe.Refund];
      for (const r of refunds) await syncRefund(tx, r, after);
      break;
    }
    case "charge.dispute.created":
    case "charge.dispute.updated":
    case "charge.dispute.closed": {
      const d = event.data.object as Stripe.Dispute;
      const piId = typeof d.payment_intent === "string" ? d.payment_intent : d.payment_intent?.id;
      if (!piId) break;
      await syncDispute(tx, event.type, d, piId);
      break;
    }
    default:
      break;
  }
}

/**
 * `livemode` = false : paiement Stripe en mode test (carte de test). La commande est alors marquée
 * « test » (exclue des ventes et statistiques) et n'est JAMAIS transmise au fournisseur.
 */
async function markOrderPaid(tx: Tx, s: Stripe.Checkout.Session, after: AfterCommit, livemode = true) {
  const orderId = s.metadata?.orderId ?? s.client_reference_id;
  // Session étrangère à la boutique (ex. `stripe trigger`, autre intégration) : rien à faire.
  // On répond 200 pour que Stripe ne réessaie pas indéfiniment ; les vraies erreurs restent en 500.
  if (!orderId) {
    logger.warn({ sessionId: s.id }, "Webhook Stripe : session sans référence de commande, ignorée");
    return;
  }
  const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: { include: { product: true } } } });
  if (!order) {
    logger.warn({ sessionId: s.id, orderId }, "Webhook Stripe : commande introuvable, session ignorée");
    return;
  }
  if (order.paymentStatus === "SUCCEEDED") return; // déjà confirmée

  // Contrôle de cohérence : montant et devise doivent correspondre exactement.
  if (s.amount_total !== order.totalCents || (s.currency ?? "").toUpperCase() !== order.currency) {
    // Alerte écrite hors transaction : la transaction est annulée juste après (Stripe réessaiera),
    // l'alerte doit survivre à cette annulation.
    await notifyAdmins({ level: "error", type: "payment_mismatch", title: `Montant incohérent — ${order.number}`, body: `Stripe : ${s.amount_total} ${s.currency}, commande : ${order.totalCents} ${order.currency}`, link: `/admin/commandes/${order.id}` }).catch(() => undefined);
    throw new Error(`Montant payé incohérent pour la commande ${order.number}`);
  }

  const piId = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id ?? null;
  const wasCancelled = order.status === "CANCELLED";

  await tx.payment.updateMany({
    where: { orderId: order.id, status: { in: ["PENDING", "FAILED", "CANCELLED"] } },
    data: { status: "SUCCEEDED", stripePaymentIntentId: piId, amountCents: s.amount_total ?? order.totalCents, paymentMethodType: s.payment_method_types?.[0] ?? null },
  });
  await tx.order.update({
    where: { id: order.id },
    data: { paymentStatus: "SUCCEEDED", paidAt: new Date(), stripePaymentIntentId: piId, stripeCheckoutSessionId: s.id, ...(livemode ? {} : { isTest: true }) },
  });
  const isTest = !livemode || order.isTest;

  // Stock : la réservation devient une sortie définitive.
  for (const i of order.items) {
    if (!i.product?.trackInventory) continue;
    const where = i.variantId ? { variantId: i.variantId } : { productId: i.productId! };
    const inv = await tx.inventory.findUnique({ where: where as never });
    if (!inv) continue;
    if (wasCancelled) {
      // Paiement arrivé après expiration (rare) : sortie directe sans réservation.
      await tx.$executeRaw`UPDATE "Inventory" SET "quantity" = GREATEST(0, "quantity" - ${i.quantity}), "updatedAt" = now() WHERE "id" = ${inv.id}`;
    } else {
      await tx.$executeRaw`UPDATE "Inventory" SET "quantity" = GREATEST(0, "quantity" - ${i.quantity}), "reserved" = GREATEST(0, "reserved" - ${i.quantity}), "updatedAt" = now() WHERE "id" = ${inv.id}`;
    }
    const after = await tx.inventory.findUnique({ where: { id: inv.id } });
    if (after && after.quantity - after.reserved <= after.lowStockThreshold) {
      await tx.product.update({ where: { id: i.productId! }, data: { availability: after.quantity - after.reserved <= 0 ? "OUT_OF_STOCK" : "LOW_STOCK" } });
    }
  }
  // Les ventes de test ne comptent pas dans les meilleures ventes.
  if (!isTest) {
    for (const i of order.items) {
      if (i.productId) await tx.product.update({ where: { id: i.productId }, data: { salesCount: { increment: i.quantity } } });
    }
  }
  if (order.couponId) await tx.coupon.update({ where: { id: order.couponId }, data: { usedCount: { increment: 1 } } });
  if (order.userId) await tx.cart.updateMany({ where: { userId: order.userId, status: "active" }, data: { status: "converted" } });

  await transitionOrder(tx, order.id, "PAID", { message: "Paiement confirmé par Stripe", force: wasCancelled });
  await transitionOrder(tx, order.id, "CONFIRMED", { message: "Commande validée" });
  if (wasCancelled) {
    await notifyAdmins({ level: "warning", type: "late_payment", title: `Paiement reçu après expiration — ${order.number}`, body: "Vérifier la disponibilité fournisseur.", link: `/admin/commandes/${order.id}` }, tx);
  }
  const invoice = await createInvoiceForOrder(tx, order.id);

  after.push(async () => {
    const full = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true } });
    await sendEmail({ type: "order_confirmation", to: full.email, data: { order: orderSummaryForEmail(full) }, idempotencyKey: `order_confirmation:${full.id}`, relatedOrderId: full.id });
    await sendEmail({
      type: "invoice_available",
      to: full.email,
      data: { orderNumber: full.number, invoiceNumber: invoice.number, url: full.userId ? `${siteUrl()}/compte/commandes/${full.number}` : `${siteUrl()}/suivi-commande?commande=${full.number}&cle=${full.guestAccessToken}` },
      idempotencyKey: `invoice_available:${invoice.id}`,
      relatedOrderId: full.id,
    });
    if (isTest) {
      // Paiement de test : aucune transmission fournisseur, même si la transmission CJ est activée.
      await notifyAdmins({ level: "info", type: "test_order_paid", title: `Commande de test payée — ${full.number}`, body: "Paiement Stripe en mode test : commande marquée « test », non transmise au fournisseur.", link: `/admin/commandes/${full.id}` });
      return;
    }
    // Déclenchement du traitement fournisseur (asynchrone, avec tentatives).
    const queued = await enqueue(QUEUES.supplierOrders, "place", { orderId: full.id }, `supplier-order:${full.id}`).catch(() => false);
    if (!queued) {
      // Sans file de tâches (pas de Redis) : la maintenance horaire transmet les lignes CJ si la transmission est activée.
      const auto = (await getSetting("cj")).orderMode === "live_unpaid";
      await notifyAdmins({ level: auto ? "info" : "warning", type: "supplier_order_manual", title: auto ? `Commande ${full.number} payée : envoi à CJ dans l'heure` : `Commande ${full.number} à transmettre au fournisseur`, body: auto ? "La commande sera créée chez CJ sans paiement. Une alerte vous dira quand la régler sur MyCJ." : "Transmission automatique désactivée : transmission manuelle requise.", link: `/admin/commandes/${full.id}` });
    }
  });
}

async function markPaymentFailed(tx: Tx, orderId: string | undefined, code: string | null, message: string, after: AfterCommit) {
  if (!orderId) return;
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentStatus === "SUCCEEDED") return;
  await tx.payment.updateMany({ where: { orderId, status: "PENDING" }, data: { status: "FAILED", failureCode: code, failureMessage: message.slice(0, 500) } });
  await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "FAILED" } });
  await tx.orderEvent.create({ data: { orderId, toStatus: order.status, message: "Tentative de paiement refusée", isPublic: false } });
  after.push(() =>
    sendEmail({ type: "payment_failed", to: order.email, data: { orderNumber: order.number, retryUrl: `${siteUrl()}/panier` }, idempotencyKey: `payment_failed:${orderId}:${code ?? "x"}`, relatedOrderId: orderId }),
  );
}

/** Statut de paiement d'une commande hors litige, selon ce qui a déjà été remboursé. */
function settledPaymentStatus(order: { refundedCents: number; totalCents: number }) {
  if (order.refundedCents <= 0) return "SUCCEEDED" as const;
  return order.refundedCents >= order.totalCents ? ("REFUNDED" as const) : ("PARTIALLY_REFUNDED" as const);
}

/**
 * Litiges : la commande ET le paiement suivent le même statut.
 * - ouverture : DISPUTED ;
 * - clôture gagnée : retour au statut d'avant le litige (payé, ou remboursé en partie / en totalité) ;
 * - clôture perdue : reste DISPUTED (fonds repris par la banque), alerte administrateur.
 */
async function syncDispute(tx: Tx, type: string, d: Stripe.Dispute, piId: string) {
  const payment = await tx.payment.findUnique({ where: { stripePaymentIntentId: piId }, include: { order: true } });
  if (!payment) return;
  const closed = type === "charge.dispute.closed";
  const won = closed && d.status === "won";
  const status = won ? settledPaymentStatus(payment.order) : "DISPUTED";
  await tx.payment.update({ where: { id: payment.id }, data: { disputeId: d.id, disputeStatus: d.status, status } });
  await tx.order.update({ where: { id: payment.orderId }, data: { paymentStatus: status } });
  if (type === "charge.dispute.updated") return; // évolution intermédiaire : pas de nouvelle alerte
  const title = closed ? `Litige ${won ? "gagné" : "perdu"} — ${payment.order.number}` : `Litige ouvert — ${payment.order.number}`;
  await notifyAdmins({ level: won ? "info" : "error", type: "dispute", title, body: `Motif : ${d.reason} · statut Stripe : ${d.status}`, link: `/admin/commandes/${payment.orderId}` }, tx);
}

async function syncRefund(tx: Tx, r: Stripe.Refund, after: AfterCommit) {
  const status: Prisma.RefundUpdateInput["status"] =
    r.status === "succeeded" ? "SUCCEEDED" : r.status === "failed" ? "FAILED" : r.status === "canceled" ? "CANCELLED" : "PENDING";
  const piId = typeof r.payment_intent === "string" ? r.payment_intent : r.payment_intent?.id;
  let refund = await tx.refund.findUnique({ where: { stripeRefundId: r.id } });
  if (!refund && r.metadata?.refundId) refund = await tx.refund.findUnique({ where: { id: r.metadata.refundId } });
  if (!refund) {
    // Remboursement effectué directement depuis le tableau de bord Stripe.
    const order = piId ? await tx.order.findUnique({ where: { stripePaymentIntentId: piId } }) : null;
    if (!order) return;
    refund = await tx.refund.upsert({
      where: { stripeRefundId: r.id },
      create: { orderId: order.id, amountCents: r.amount, stripeRefundId: r.id, reason: "Remboursement effectué depuis Stripe", status: "PENDING" },
      update: {},
    });
  }

  if (status !== "SUCCEEDED") {
    // Un remboursement déjà comptabilisé n'est jamais « dé-comptabilisé » automatiquement.
    const moved = await tx.refund.updateMany({ where: { id: refund.id, status: { not: "SUCCEEDED" } }, data: { status, stripeRefundId: r.id } });
    if (moved.count === 0 && status === "FAILED") {
      await notifyAdmins({ level: "error", type: "refund_failed_after_success", title: `Remboursement échoué après validation — ${r.id}`, body: "Stripe signale l'échec d'un remboursement déjà comptabilisé : vérifier la commande et le client.", link: `/admin/commandes/${refund.orderId}` }, tx);
    }
    return;
  }

  // Comptabilisation une seule fois : la ligne est verrouillée par la mise à jour conditionnelle,
  // un second événement concurrent (refund.updated + charge.refunded) trouve 0 ligne et s'arrête.
  const claimed = await tx.refund.updateMany({ where: { id: refund.id, status: { not: "SUCCEEDED" } }, data: { status: "SUCCEEDED", stripeRefundId: r.id } });
  if (claimed.count === 0) return;

  // Incrément atomique : deux remboursements différents de la même commande ne s'écrasent pas.
  const incremented = await tx.order.update({ where: { id: refund.orderId }, data: { refundedCents: { increment: refund.amountCents } } });
  const refunded = Math.min(incremented.totalCents, incremented.refundedCents);
  const full = refunded >= incremented.totalCents;
  const disputed = incremented.paymentStatus === "DISPUTED";
  const paymentStatus = disputed ? "DISPUTED" : full ? "REFUNDED" : "PARTIALLY_REFUNDED";
  const order = await tx.order.update({ where: { id: incremented.id }, data: { refundedCents: refunded, paymentStatus } });
  await tx.payment.updateMany({ where: { orderId: order.id, status: { in: ["SUCCEEDED", "PARTIALLY_REFUNDED"] } }, data: { status: full ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
  await transitionOrder(tx, order.id, full ? "REFUNDED" : "PARTIALLY_REFUNDED", { message: `Remboursement de ${(refund.amountCents / 100).toFixed(2)} €`, force: true });
  await createInvoiceForOrder(tx, order.id, { creditNoteCents: refund.amountCents });
  if (refund.returnRequestId) await markReturnRefunded(tx, refund.returnRequestId, refund.amountCents);
  const amountCents = refund.amountCents;
  const refundId = refund.id;
  after.push(() =>
    sendEmail({ type: "refund_confirmed", to: order.email, data: { orderNumber: order.number, amountCents }, idempotencyKey: `refund_confirmed:${refundId}`, relatedOrderId: order.id }),
  );
}
