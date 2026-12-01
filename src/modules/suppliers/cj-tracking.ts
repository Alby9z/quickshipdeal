import "server-only";
import type { ShipmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { cjConfigured, cjRequest } from "@/integrations/cj/client";
import { notifyAdmins } from "@/modules/audit/service";
import { addTrackingEvent, createShipment } from "@/modules/shipping/service";

/**
 * Récupération du suivi des commandes transmises à CJdropshipping :
 * 1. GET /shopping/order/getOrderDetail : numéro de suivi et transporteur dès l'expédition par CJ
 *    → création de l'expédition, commande « expédiée », e-mail au client avec le numéro de suivi ;
 * 2. GET /logistic/trackInfo : statut du colis (en transit, livré…) → statut commande + e-mail client.
 * Ne crée jamais de commande ni de paiement chez CJ. Sans commande CJ réelle, rien n'est appelé.
 */

type CjOrderDetail = { orderId?: string; orderStatus?: string; trackNumber?: string | null; logisticName?: string | null };
type CjTrackInfo = { trackingNumber?: string; trackingStatus?: string | null; deliveryTime?: string | null; lastMileCarrier?: string | null; lastTrackNumber?: string | null };

const OPEN_ORDER_STATUSES = ["CONFIRMED", "SUPPLIER_PROCESSING", "SUPPLIER_ORDERED", "AWAITING_SHIPMENT"] as const;
const TRACKED: ShipmentStatus[] = ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"];

/** Statut CJ (texte libre côté transporteur) → statut d'expédition boutique. Inconnu = null (rien d'inventé). */
export function mapCjTrackingStatus(raw: string | null | undefined): ShipmentStatus | null {
  const s = (raw ?? "").toLowerCase();
  if (!s) return null;
  if (/deliver(ed|y success)|signed|livr/.test(s) && !/fail|attempt|out for/.test(s)) return "DELIVERED";
  if (/out for delivery|en cours de livraison/.test(s)) return "OUT_FOR_DELIVERY";
  if (/return(ed)? to sender|retourn/.test(s)) return "RETURNED";
  if (/fail|exception|undeliverable|attempt|échec/.test(s)) return "FAILED";
  if (/transit|shipped|in transit|dispatch|arrived|depart|accepted|picked/.test(s)) return "IN_TRANSIT";
  return null;
}

const STATUS_TEXT: Record<ShipmentStatus, string> = {
  PENDING: "En attente",
  SHIPPED: "Colis pris en charge",
  IN_TRANSIT: "Colis en transit",
  OUT_FOR_DELIVERY: "Colis en cours de livraison",
  DELIVERED: "Colis livré",
  FAILED: "Incident de livraison signalé par le transporteur",
  RETURNED: "Colis retourné à l'expéditeur",
};

async function carrierFor(logisticName: string) {
  const name = logisticName.trim() || "Transporteur CJ";
  const code = `cj-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "transport"}`;
  // Suivi multi-transporteurs public (17TRACK) : les numéros CJ couvrent plusieurs transporteurs successifs.
  return db.carrier.upsert({ where: { code }, create: { code, name, trackingUrlTemplate: "https://t.17track.net/fr#nums={tracking}" }, update: {} });
}

export async function syncCjTracking(opts: { limit?: number } = {}) {
  if (!cjConfigured()) return { skipped: true as const, shipped: 0, updated: 0, errors: 0 };
  let shipped = 0, updated = 0, errors = 0;

  // 1. Commandes transmises à CJ, pas encore expédiées : récupérer le numéro de suivi.
  const items = await db.orderItem.findMany({
    where: { supplierOrderRef: { not: null }, supplier: { type: "CJDROPSHIPPING" }, order: { status: { in: [...OPEN_ORDER_STATUSES] } } },
    select: { orderId: true, supplierOrderRef: true },
    take: opts.limit ?? 50,
  });
  const refs = new Map<string, string>(); // cjOrderId → orderId
  for (const i of items) refs.set(i.supplierOrderRef!, i.orderId);
  for (const [cjOrderId, orderId] of refs) {
    try {
      const d = await cjRequest<CjOrderDetail>("/shopping/order/getOrderDetail", { query: { orderId: cjOrderId } });
      const status = (d?.orderStatus ?? "").toUpperCase();
      await db.orderItem.updateMany({ where: { orderId, supplierOrderRef: cjOrderId }, data: { supplierStatus: `CJ_${status || "INCONNU"}` } });
      if (status === "CANCELLED") {
        await notifyAdmins({ level: "error", type: "supplier_order_cancelled", title: `Commande CJ ${cjOrderId} annulée par CJ`, body: "Proposer une alternative ou rembourser le client.", link: `/admin/commandes/${orderId}` });
        continue;
      }
      const tracking = d?.trackNumber?.trim();
      if (!tracking) continue;
      const exists = await db.shipment.findFirst({ where: { orderId, trackingNumber: tracking } });
      if (exists) continue;
      const carrier = await carrierFor(d?.logisticName ?? "");
      await createShipment({ orderId, carrierId: carrier.id, trackingNumber: tracking, actorId: null, source: "cj" });
      shipped++;
    } catch (e) {
      errors++;
      logger.warn({ err: (e as Error).message, cjOrderId }, "Suivi CJ : détail de commande indisponible");
    }
  }

  // 2. Colis expédiés via CJ : statut transporteur.
  const shipments = await db.shipment.findMany({
    where: { source: "cj", status: { in: TRACKED }, trackingNumber: { not: null } },
    orderBy: { lastCheckedAt: { sort: "asc", nulls: "first" } },
    take: opts.limit ?? 50,
  });
  for (const s of shipments) {
    try {
      const raw = await cjRequest<CjTrackInfo[] | CjTrackInfo>("/logistic/trackInfo", { query: { trackNumber: s.trackingNumber! } });
      const info = Array.isArray(raw) ? raw[0] : raw;
      const next = mapCjTrackingStatus(info?.trackingStatus);
      await db.shipment.update({ where: { id: s.id }, data: { lastCheckedAt: new Date() } });
      if (!next || next === s.status) continue;
      const at = next === "DELIVERED" && info?.deliveryTime && !Number.isNaN(Date.parse(info.deliveryTime)) ? new Date(info.deliveryTime) : new Date();
      const desc = info?.lastMileCarrier && info.lastTrackNumber ? `${STATUS_TEXT[next]} (${info.lastMileCarrier} ${info.lastTrackNumber})` : STATUS_TEXT[next];
      const ev = await addTrackingEvent({ shipmentId: s.id, occurredAt: at, description: desc, status: next, source: "cj" });
      if (ev) updated++;
      if (next === "FAILED" || next === "RETURNED")
        await notifyAdmins({ level: "error", type: "delivery_issue", title: `Incident de livraison — ${s.trackingNumber}`, body: desc, link: `/admin/commandes/${s.orderId}` });
    } catch (e) {
      errors++;
      logger.warn({ err: (e as Error).message, shipmentId: s.id }, "Suivi CJ : statut colis indisponible");
    }
  }
  return { skipped: false as const, shipped, updated, errors };
}
