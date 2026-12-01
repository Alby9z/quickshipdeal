import type { OrderStatus, ReturnStatus, ReturnType } from "@prisma/client";
import { db, type Tx } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { audit, notifyAdmins } from "@/modules/audit/service";
import { sendEmail } from "@/modules/emails/service";
import { nextReturnNumber } from "@/modules/orders/numbering";
import { transitionOrder } from "@/modules/orders/service";
import { getSetting } from "@/modules/settings/service";

/**
 * Après-vente : rétractation, produit endommagé / défectueux / non conforme, erreur de produit,
 * colis non reçu, livraison refusée, annulation avant expédition.
 * Chaque demande a un statut, un historique (ReturnEvent) et un fil de messages client ↔ équipe.
 * Aucun remboursement n'est déclenché ici : il se fait explicitement depuis l'administration (Stripe).
 */

export const RETURN_TYPE_LABELS: Record<ReturnType, string> = {
  WITHDRAWAL: "Rétractation (changement d'avis)",
  DAMAGED: "Produit endommagé",
  DEFECTIVE: "Produit défectueux",
  NOT_AS_DESCRIBED: "Produit non conforme à la description",
  WRONG_ITEM: "Erreur de produit",
  NOT_RECEIVED: "Colis non reçu",
  DELIVERY_REFUSED: "Livraison refusée / colis retourné",
  CANCELLATION: "Annulation avant expédition",
  OTHER: "Autre demande",
};

export const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  REQUESTED: "Demandée",
  IN_REVIEW: "En cours d'examen",
  APPROVED: "Acceptée",
  REJECTED: "Refusée",
  RECEIVED: "Retour reçu",
  REFUNDED: "Remboursée",
  CLOSED: "Clôturée",
};

/** Statuts de commande pour lesquels chaque type de demande est recevable. */
const SHIPPED: OrderStatus[] = ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "DELIVERY_FAILED", "PARTIALLY_REFUNDED", "RETURN_REQUESTED"];
const AFTER_DELIVERY: OrderStatus[] = ["DELIVERED", "PARTIALLY_REFUNDED", "RETURN_REQUESTED", "RETURN_RECEIVED"];
const BEFORE_SHIPPING: OrderStatus[] = ["PAID", "CONFIRMED", "SUPPLIER_PROCESSING", "SUPPLIER_ORDERED", "AWAITING_SHIPMENT"];
export const ALLOWED_ORDER_STATUSES: Record<ReturnType, OrderStatus[]> = {
  WITHDRAWAL: [...BEFORE_SHIPPING, ...SHIPPED],
  DAMAGED: AFTER_DELIVERY,
  DEFECTIVE: AFTER_DELIVERY,
  NOT_AS_DESCRIBED: AFTER_DELIVERY,
  WRONG_ITEM: AFTER_DELIVERY,
  NOT_RECEIVED: ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERY_FAILED", "DELIVERED"],
  DELIVERY_REFUSED: ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERY_FAILED"],
  CANCELLATION: BEFORE_SHIPPING,
  OTHER: [...BEFORE_SHIPPING, ...SHIPPED, "RETURN_RECEIVED"],
};

/** Types qui exigent une description (et idéalement des photos envoyées au support). */
const NEEDS_DETAILS: ReturnType[] = ["DAMAGED", "DEFECTIVE", "NOT_AS_DESCRIBED", "WRONG_ITEM", "OTHER"];

/** Transitions autorisées : pas de retour en arrière depuis un état final. */
export const RETURN_TRANSITIONS: Record<ReturnStatus, ReturnStatus[]> = {
  REQUESTED: ["IN_REVIEW", "APPROVED", "REJECTED", "CLOSED"],
  IN_REVIEW: ["APPROVED", "REJECTED", "CLOSED"],
  APPROVED: ["RECEIVED", "REFUNDED", "CLOSED", "IN_REVIEW"],
  RECEIVED: ["REFUNDED", "CLOSED", "REJECTED"],
  REJECTED: ["IN_REVIEW", "CLOSED"],
  REFUNDED: ["CLOSED"],
  CLOSED: [],
};

const OPEN: ReturnStatus[] = ["REQUESTED", "IN_REVIEW", "APPROVED", "RECEIVED"];

/** Échéance légale de remboursement d'une rétractation : 14 jours après la demande (art. L221-24 C. conso). */
export function legalRefundDeadline(r: { type: ReturnType; createdAt: Date }) {
  return r.type === "WITHDRAWAL" ? new Date(r.createdAt.getTime() + 14 * 24 * 3600 * 1000) : null;
}

const customerUrl = (number: string) => `${siteUrl()}/compte/retours/${number}`;

export async function createReturnRequest(args: {
  userId: string | null;
  orderId: string;
  type: ReturnType;
  items: { orderItemId: string; quantity: number }[];
  details?: string;
}) {
  const store = await getSetting("store");
  const order = await db.order.findUnique({ where: { id: args.orderId }, include: { items: true, shipments: true } });
  // Même message que la commande existe ou non : pas d'information sur les commandes des autres.
  if (!order || (args.userId && order.userId !== args.userId)) throw new AppError("Commande introuvable.", "NOT_FOUND", 404);
  if (!ALLOWED_ORDER_STATUSES[args.type].includes(order.status))
    throw new AppError(
      args.type === "CANCELLATION"
        ? "La commande est déjà expédiée : l'annulation n'est plus possible, mais vous pourrez exercer votre droit de rétractation à réception."
        : args.type === "NOT_RECEIVED" || args.type === "DELIVERY_REFUSED"
          ? "Cette demande n'est possible qu'une fois la commande expédiée."
          : "Cette demande sera possible une fois la commande livrée.",
    );
  const deliveredAt = order.shipments.find((s) => s.deliveredAt)?.deliveredAt;
  if (args.type === "WITHDRAWAL" && deliveredAt && Date.now() - deliveredAt.getTime() > store.returnWindowDays * 24 * 3600 * 1000)
    throw new AppError(`Le délai de rétractation de ${store.returnWindowDays} jours est dépassé. Vous pouvez toutefois faire une réclamation au titre de la garantie légale de conformité (2 ans).`);
  const details = args.details?.trim() || undefined;
  if (NEEDS_DETAILS.includes(args.type) && (!details || details.length < 10))
    throw new AppError("Décrivez le problème en quelques mots (10 caractères minimum).");

  // Annulation / colis non reçu / livraison refusée : toute la commande. Sinon : les articles choisis.
  const wholeOrder = ["CANCELLATION", "NOT_RECEIVED", "DELIVERY_REFUSED"].includes(args.type);
  const valid = wholeOrder
    ? order.items.map((i) => ({ orderItemId: i.id, quantity: i.quantity }))
    : args.items.filter((i) => order.items.some((oi) => oi.id === i.orderItemId && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= oi.quantity));
  if (valid.length === 0) throw new AppError("Sélectionnez au moins un article.");

  const duplicate = await db.returnRequest.findFirst({ where: { orderId: order.id, type: args.type, status: { in: OPEN } } });
  if (duplicate) throw new AppError(`Une demande du même type est déjà en cours pour cette commande (${duplicate.number}).`);

  const rr = await db.$transaction(async (tx) => {
    const r = await tx.returnRequest.create({
      data: {
        number: await nextReturnNumber(tx),
        orderId: order.id,
        userId: args.userId,
        type: args.type,
        reason: RETURN_TYPE_LABELS[args.type],
        details,
        items: valid,
        isWithdrawal: args.type === "WITHDRAWAL",
        events: { create: { authorId: args.userId, toStatus: "REQUESTED", message: details ?? null } },
      },
    });
    if (order.status === "DELIVERED") await transitionOrder(tx, order.id, "RETURN_REQUESTED", { actorId: args.userId, message: `Demande ${r.number}` });
    await notifyAdmins(
      {
        level: args.type === "WITHDRAWAL" || args.type === "CANCELLATION" ? "warning" : "info",
        type: "return_request",
        title: `${RETURN_TYPE_LABELS[args.type]} — ${r.number} (commande ${order.number})`,
        body: args.type === "WITHDRAWAL" ? "Rétractation : remboursement légal au plus tard 14 jours après la demande." : undefined,
        link: `/admin/retours/${r.id}`,
      },
      tx,
    );
    return r;
  });
  await sendEmail({ type: "return_received", to: order.email, data: { returnNumber: rr.number, orderNumber: order.number }, idempotencyKey: `return_received:${rr.id}`, relatedOrderId: order.id });
  return rr;
}

/** Changement de statut par l'équipe, avec message au client (facultatif) et note interne (facultative). */
export async function updateReturnStatus(args: { id: string; status: ReturnStatus; actorId: string; message?: string | null; internalNote?: string | null }) {
  const r = await db.returnRequest.findUnique({ where: { id: args.id }, include: { order: true } });
  if (!r) throw new AppError("Demande introuvable.", "NOT_FOUND", 404);
  const message = args.message?.trim() || null;
  const internalNote = args.internalNote?.trim() || null;
  if (args.status !== r.status && !RETURN_TRANSITIONS[r.status].includes(args.status))
    throw new AppError(`Passage de « ${RETURN_STATUS_LABELS[r.status]} » à « ${RETURN_STATUS_LABELS[args.status]} » non autorisé.`);
  if (args.status === "REJECTED" && !message) throw new AppError("Un refus doit être motivé auprès du client (message obligatoire).");
  if (args.status === r.status && !message && !internalNote) return r;

  await db.$transaction(async (tx) => {
    if (args.status !== r.status) {
      await tx.returnRequest.update({ where: { id: r.id }, data: { status: args.status, closedAt: args.status === "CLOSED" ? new Date() : null } });
      await tx.returnEvent.create({ data: { returnRequestId: r.id, authorId: args.actorId, fromStaff: true, fromStatus: r.status, toStatus: args.status, message } });
      if (args.status === "RECEIVED" && r.order.status === "RETURN_REQUESTED") await transitionOrder(tx, r.orderId, "RETURN_RECEIVED", { actorId: args.actorId, message: `Retour ${r.number} reçu` });
    } else if (message) {
      await tx.returnEvent.create({ data: { returnRequestId: r.id, authorId: args.actorId, fromStaff: true, message } });
    }
    if (internalNote) await tx.returnEvent.create({ data: { returnRequestId: r.id, authorId: args.actorId, fromStaff: true, message: internalNote, isInternal: true } });
    await audit({ actorId: args.actorId, action: "return.status", entityType: "ReturnRequest", entityId: r.id, changes: { from: r.status, to: args.status } }, tx);
  });

  if (args.status !== r.status || message) {
    await sendEmail({
      type: "return_update",
      to: r.order.email,
      data: { returnNumber: r.number, orderNumber: r.order.number, status: RETURN_STATUS_LABELS[args.status], message, url: customerUrl(r.number) },
      idempotencyKey: `return_update:${r.id}:${args.status}:${Date.now()}`,
      relatedOrderId: r.orderId,
    });
  }
  return db.returnRequest.findUniqueOrThrow({ where: { id: r.id } });
}

/** Message dans le fil d'une demande. Côté client : uniquement sur ses propres demandes. */
export async function addReturnMessage(args: { returnNumber: string; authorId: string; message: string; fromStaff: boolean; internal?: boolean }) {
  const message = args.message.trim();
  if (message.length < 2 || message.length > 3000) throw new AppError("Message vide ou trop long (3000 caractères maximum).");
  const r = await db.returnRequest.findUnique({ where: { number: args.returnNumber }, include: { order: true } });
  if (!r || (!args.fromStaff && r.userId !== args.authorId)) throw new AppError("Demande introuvable.", "NOT_FOUND", 404);
  if (!args.fromStaff && r.status === "CLOSED") throw new AppError("Cette demande est clôturée. Contactez le support pour la rouvrir.");
  const internal = args.fromStaff && Boolean(args.internal);
  await db.returnEvent.create({ data: { returnRequestId: r.id, authorId: args.authorId, fromStaff: args.fromStaff, message, isInternal: internal } });
  if (!args.fromStaff) {
    await notifyAdmins({ type: "return_message", title: `Nouveau message client — ${r.number}`, body: message.slice(0, 200), link: `/admin/retours/${r.id}` });
  } else if (!internal) {
    await sendEmail({
      type: "return_update",
      to: r.order.email,
      data: { returnNumber: r.number, orderNumber: r.order.number, status: RETURN_STATUS_LABELS[r.status], message, url: customerUrl(r.number) },
      idempotencyKey: `return_message:${r.id}:${Date.now()}`,
      relatedOrderId: r.orderId,
    });
  }
  return r;
}

/** Appelé par le webhook Stripe quand un remboursement lié à une demande est confirmé. */
export async function markReturnRefunded(tx: Tx, returnRequestId: string, amountCents: number) {
  const r = await tx.returnRequest.findUnique({ where: { id: returnRequestId } });
  if (!r || r.status === "REFUNDED" || r.status === "CLOSED") return;
  await tx.returnRequest.update({ where: { id: r.id }, data: { status: "REFUNDED" } });
  await tx.returnEvent.create({
    data: { returnRequestId: r.id, fromStaff: true, fromStatus: r.status, toStatus: "REFUNDED", message: `Remboursement de ${(amountCents / 100).toFixed(2).replace(".", ",")} € confirmé par Stripe.` },
  });
}
