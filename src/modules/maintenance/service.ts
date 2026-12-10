import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { siteUrl } from "@/lib/env";
import { stripeClient } from "@/integrations/stripe/client";
import { activeTrackingAdapter } from "@/integrations/tracking";
import { releaseOrder } from "@/modules/checkout/release";
import { addTrackingEvent } from "@/modules/shipping/service";
import { notifyAdmins } from "@/modules/audit/service";
import { sendEmail } from "@/modules/emails/service";
import { orderTrackingUrl } from "@/modules/orders/service";
import { getSetting } from "@/modules/settings/service";
import type { ShipmentStatus } from "@prisma/client";

/** Passe en « publié » les articles programmés dont la date est atteinte. */
export async function publishScheduledPosts(now = new Date()) {
  const r = await db.blogPost.updateMany({ where: { status: "SCHEDULED", publishAt: { lte: now } }, data: { status: "PUBLISHED" } });
  return r.count;
}

/**
 * Commandes restées « en attente de paiement » : on interroge Stripe pour connaître l'état réel
 * de la session. Rien n'est jamais marqué payé ici — seul le webhook le fait.
 */
export async function reconcilePendingOrders(now = new Date(), maxAgeMinutes = 90) {
  const stale = await db.order.findMany({ where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(now.getTime() - maxAgeMinutes * 60000) } }, take: 100 });
  const stripe = stripeClient();
  let released = 0;
  for (const o of stale) {
    try {
      if (stripe && o.stripeCheckoutSessionId) {
        const s = await stripe.checkout.sessions.retrieve(o.stripeCheckoutSessionId);
        if (s.status === "open") continue; // encore payable : Stripe l'expirera lui-même
        if (s.payment_status === "paid" || s.status === "complete") {
          await notifyAdmins({ level: "warning", type: "webhook_missing", title: `Paiement ${o.number} confirmé chez Stripe mais webhook non reçu`, body: "Vérifiez la configuration du webhook Stripe puis rejouez l'événement depuis le tableau de bord Stripe.", link: `/admin/commandes/${o.id}` });
          continue;
        }
      }
      await releaseOrder(o.id, "Session de paiement expirée ou abandonnée");
      released++;
    } catch (e) {
      logger.error({ err: e, orderId: o.id }, "Rapprochement commande en attente impossible");
    }
  }
  return released;
}

/** Relance de panier abandonné : uniquement si activée ET client connecté ayant accepté les e-mails marketing. */
export async function remindAbandonedCarts(now = new Date()) {
  const store = await getSetting("store");
  if (!store.abandonedCartEnabled) return 0;
  const before = new Date(now.getTime() - store.abandonedCartDelayHours * 3600000);
  const after = new Date(now.getTime() - 7 * 86400000);
  const carts = await db.cart.findMany({
    where: { status: "active", abandonedReminderSentAt: null, updatedAt: { lt: before, gt: after }, items: { some: {} }, user: { isBlocked: false, deletedAt: null, profile: { marketingOptIn: true } } },
    include: { user: true },
    take: 200,
  });
  let sent = 0;
  for (const c of carts) {
    if (!c.user) continue;
    const r = await sendEmail({ type: "abandoned_cart", to: c.user.email, data: { cartUrl: `${siteUrl()}/panier`, unsubscribeUrl: `${siteUrl()}/compte/profil` }, idempotencyKey: `abandoned:${c.id}`, marketingConsent: true });
    await db.cart.update({ where: { id: c.id }, data: { abandonedReminderSentAt: now } });
    if (r) sent++;
  }
  return sent;
}

/** Alerte stock faible (une notification par produit et par jour). */
export async function lowStockAlerts() {
  const rows = await db.$queryRaw<{ id: string; name: string; available: number; threshold: number }[]>`
    SELECT p."id", p."name", (i."quantity" - i."reserved")::int AS available, i."lowStockThreshold"::int AS threshold
    FROM "Product" p JOIN "Inventory" i ON i."productId" = p."id"
    WHERE p."status" = 'PUBLISHED' AND p."deletedAt" IS NULL AND p."trackInventory" = true AND (i."quantity" - i."reserved") <= i."lowStockThreshold"`;
  const since = new Date(Date.now() - 86400000);
  let created = 0;
  for (const r of rows) {
    const already = await db.notification.findFirst({ where: { type: "low_stock", link: `/admin/produits/${r.id}`, createdAt: { gte: since } } });
    if (already) continue;
    await notifyAdmins({ level: r.available <= 0 ? "error" : "warning", type: "low_stock", title: r.available <= 0 ? `Rupture : ${r.name}` : `Stock faible : ${r.name}`, body: `${r.available} disponible(s), seuil ${r.threshold}.`, link: `/admin/produits/${r.id}` });
    created++;
  }
  return created;
}

/** Suivi automatique : uniquement si un fournisseur de suivi est réellement configuré. Sinon, rien n'est inventé. */
export async function syncTracking() {
  const adapter = activeTrackingAdapter();
  if (!adapter?.fetch) return { skipped: true as const, updated: 0 };
  const shipments = await db.shipment.findMany({ where: { status: { in: ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"] }, trackingNumber: { not: null } }, include: { carrier: true }, take: 200, orderBy: { lastCheckedAt: { sort: "asc", nulls: "first" } } });
  let updated = 0;
  for (const s of shipments) {
    try {
      const res = await adapter.fetch(s.trackingNumber!, s.carrier?.code);
      const events = [...res.events].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
      for (const [i, e] of events.entries()) {
        const last = i === events.length - 1;
        const ev = await addTrackingEvent({ shipmentId: s.id, occurredAt: e.occurredAt, description: e.description, location: e.location, status: (last ? res.status : s.status) as ShipmentStatus, source: adapter.key, notify: last });
        if (ev) updated++;
      }
      await db.shipment.update({ where: { id: s.id }, data: { lastCheckedAt: new Date(), ...(res.estimatedDeliveryAt ? { estimatedDeliveryAt: res.estimatedDeliveryAt } : {}) } });
    } catch (e) {
      logger.warn({ err: e, shipmentId: s.id }, "Suivi transporteur indisponible");
    }
  }
  return { skipped: false as const, updated };
}

/**
 * Alertes opérationnelles : aucune commande ne doit rester bloquée sans que l'équipe le sache.
 * Une alerte par commande (ou demande) et par type au maximum toutes les 24 h.
 */
/**
 * Prévient le client d'un retard de livraison (e-mail « delivery_delayed »), une seule fois par
 * commande ou par colis grâce à la clé d'idempotence. Une erreur d'envoi ne bloque pas les alertes.
 */
async function notifyDelay(a: { orderId: string; orderNumber: string; email: string; key: string; trackingNumber?: string | null }) {
  const order = await db.order.findUnique({ where: { id: a.orderId }, select: { number: true, guestAccessToken: true, userId: true } });
  if (!order) return;
  await sendEmail({
    type: "delivery_delayed",
    to: a.email,
    data: { orderNumber: a.orderNumber, trackingNumber: a.trackingNumber ?? null, trackingUrl: orderTrackingUrl(order) },
    idempotencyKey: a.key,
    relatedOrderId: a.orderId,
  }).catch((err: unknown) => logger.warn({ err: (err as Error).message, orderId: a.orderId }, "E-mail de retard non envoyé"));
}

export async function operationalAlerts(now = new Date()) {
  const day = 24 * 3600 * 1000;
  const since = new Date(now.getTime() - day);
  let created = 0;
  async function once(type: string, link: string, n: Omit<Parameters<typeof notifyAdmins>[0], "type" | "link">) {
    const already = await db.notification.findFirst({ where: { type, link, createdAt: { gte: since } } });
    if (already) return;
    await notifyAdmins({ ...n, type, link });
    created++;
  }

  // 1. Payée depuis plus de 24 h, mais au moins une ligne non transmise au fournisseur.
  const notForwarded = await db.order.findMany({
    where: { status: { in: ["PAID", "CONFIRMED", "SUPPLIER_PROCESSING"] }, paidAt: { lt: new Date(now.getTime() - day) }, items: { some: { supplierOrderRef: null } } },
    select: { id: true, number: true, paidAt: true },
    take: 100,
  });
  for (const o of notForwarded)
    await once("order_not_forwarded", `/admin/commandes/${o.id}`, { level: "warning", title: `Commande ${o.number} payée mais non transmise au fournisseur`, body: "Payée depuis plus de 24 h. Transmettez-la (ou annulez et remboursez) pour respecter les délais annoncés." });

  // 2. Transmise au fournisseur depuis plus de 7 jours, toujours sans expédition.
  const notShipped = await db.order.findMany({
    where: { status: { in: ["SUPPLIER_ORDERED", "AWAITING_SHIPMENT"] }, updatedAt: { lt: new Date(now.getTime() - 7 * day) }, shipments: { none: {} } },
    select: { id: true, number: true, email: true },
    take: 100,
  });
  for (const o of notShipped) {
    await once("order_not_shipped", `/admin/commandes/${o.id}`, { level: "warning", title: `Commande ${o.number} : aucune expédition après 7 jours`, body: "Relancez le fournisseur et informez le client du délai." });
    // Client prévenu une seule fois (clé d'idempotence) : la commande n'est pas encore partie.
    await notifyDelay({ orderId: o.id, orderNumber: o.number, email: o.email, key: `delivery_delayed:order:${o.id}` });
  }

  // 3. Colis sans nouvelles depuis 10 jours (retard) / non livré 30 jours après expédition (perte probable).
  const inTransit = await db.shipment.findMany({
    where: { status: { in: ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"] }, shippedAt: { not: null } },
    select: { id: true, orderId: true, trackingNumber: true, shippedAt: true, lastEventAt: true, order: { select: { number: true, email: true } } },
    take: 300,
  });
  for (const s of inTransit) {
    const age = now.getTime() - s.shippedAt!.getTime();
    const quiet = now.getTime() - (s.lastEventAt ?? s.shippedAt!).getTime();
    if (age > 30 * day)
      await once("parcel_lost", `/admin/commandes/${s.orderId}`, { level: "error", title: `Colis ${s.trackingNumber} non livré après 30 jours (${s.order.number})`, body: "Perte probable : ouvrir une réclamation transporteur/fournisseur et proposer au client un renvoi ou un remboursement." });
    else if (quiet > 10 * day) {
      await once("parcel_late", `/admin/commandes/${s.orderId}`, { level: "warning", title: `Colis ${s.trackingNumber} sans nouvelles depuis 10 jours (${s.order.number})`, body: "Retard possible : vérifier le suivi et prévenir le client." });
      await notifyDelay({ orderId: s.orderId, orderNumber: s.order.number, email: s.order.email, trackingNumber: s.trackingNumber, key: `delivery_delayed:shipment:${s.id}` });
    }
  }

  // 4. Rétractations : échéance légale de remboursement (14 jours) proche ou dépassée.
  const withdrawals = await db.returnRequest.findMany({
    where: { type: "WITHDRAWAL", status: { in: ["REQUESTED", "IN_REVIEW", "APPROVED", "RECEIVED"] }, createdAt: { lt: new Date(now.getTime() - 10 * day) } },
    select: { id: true, number: true, createdAt: true },
    take: 100,
  });
  for (const r of withdrawals) {
    const late = now.getTime() - r.createdAt.getTime() > 14 * day;
    await once("return_deadline", `/admin/retours/${r.id}`, { level: late ? "error" : "warning", title: `${late ? "Échéance dépassée" : "Échéance dans moins de 4 jours"} : remboursement de la rétractation ${r.number}`, body: "Remboursement légal sous 14 jours après la demande (peut être différé jusqu'à réception du retour)." });
  }

  // 5. Demandes après-vente sans réponse depuis 48 h.
  const unanswered = await db.returnRequest.findMany({ where: { status: "REQUESTED", createdAt: { lt: new Date(now.getTime() - 2 * day) } }, select: { id: true, number: true }, take: 100 });
  for (const r of unanswered)
    await once("return_unanswered", `/admin/retours/${r.id}`, { level: "warning", title: `Demande ${r.number} sans réponse depuis 48 h`, body: "Passez-la en « En cours d'examen » et répondez au client." });

  // 6. E-mails en échec (fournisseur d'e-mails) dans les dernières 24 h.
  const failed = await db.emailLog.count({ where: { status: { in: ["FAILED", "BOUNCED"] }, updatedAt: { gte: since } } });
  if (failed > 0) await once("email_failures", "/admin/emails", { level: "error", title: `${failed} e-mail(s) en échec ces dernières 24 h`, body: "Vérifiez la configuration Resend (domaine, clé) et relancez depuis l'historique des e-mails." });

  return created;
}
