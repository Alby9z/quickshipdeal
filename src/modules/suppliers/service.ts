import { randomUUID } from "node:crypto";
import type { AvailabilityStatus, Supplier } from "@prisma/client";
import { db, type Tx } from "@/lib/db";
import { logger } from "@/lib/logger";
import { submitCjOrder } from "./cj-orders";
import { submitAliExpressOrder } from "./aliexpress-orders";
import { AliExpressApiError } from "@/integrations/aliexpress/client";
import { CjApiError } from "@/integrations/cj/client";
import { supplierAdapter, adapterStatus } from "@/integrations/suppliers";
import type { SupplierCatalogItem } from "@/integrations/suppliers/adapter";
import { notifyAdmins } from "@/modules/audit/service";
import { notifyStatusChange, transitionOrder } from "@/modules/orders/service";
import { getSetting } from "@/modules/settings/service";

/**
 * Met à jour une référence fournisseur et, si elle est liée à un produit :
 * - enregistre le nouveau prix d'achat (historique),
 * - n'ajuste le prix de vente QUE si la règle de marge automatique est activée,
 * - sinon crée une alerte quand le coût change.
 * Retourne true si le prix d'achat a changé.
 */
export async function applySupplierItem(tx: Tx, supplier: Supplier, item: SupplierCatalogItem): Promise<{ priceChanged: boolean }> {
  const existing = await tx.supplierProduct.findUnique({ where: { supplierId_externalSku: { supplierId: supplier.id, externalSku: item.externalSku } } });
  const priceChanged = existing?.costPriceCents != null && item.costPriceCents != null && existing.costPriceCents !== item.costPriceCents;
  const sp = await tx.supplierProduct.upsert({
    where: { supplierId_externalSku: { supplierId: supplier.id, externalSku: item.externalSku } },
    create: {
      supplierId: supplier.id,
      externalSku: item.externalSku,
      externalId: item.externalId,
      title: item.title,
      costPriceCents: item.costPriceCents,
      currency: item.currency ?? "EUR",
      availability: item.availability ?? "IN_STOCK",
      stockQuantity: item.stockQuantity,
      rawData: (item.raw ?? undefined) as never,
      lastSyncedAt: new Date(),
    },
    update: {
      title: item.title ?? undefined,
      costPriceCents: item.costPriceCents ?? undefined,
      availability: item.availability ?? undefined,
      stockQuantity: item.stockQuantity ?? undefined,
      lastSyncedAt: new Date(),
      ...(priceChanged ? { lastPriceChangeAt: new Date() } : {}),
    },
  });

  if (sp.productId) await updateLinkedProduct(tx, supplier, sp.productId, { costPriceCents: item.costPriceCents, availability: item.availability });
  return { priceChanged };
}

/**
 * Répercute un nouveau prix d'achat / une disponibilité sur le produit de la boutique :
 * historique du coût, prix de vente recalculé seulement si la marge automatique est activée,
 * sinon alerte. Retourne le produit à jour (null s'il n'existe plus).
 */
export async function updateLinkedProduct(
  tx: Tx,
  supplier: Supplier,
  productId: string,
  item: { costPriceCents?: number | null; availability?: AvailabilityStatus },
  opts: { silentIf?: (oldCents: number, newCents: number) => boolean } = {},
) {
  const product = await tx.product.findUnique({ where: { id: productId } });
  if (!product) return null;

  const data: { costPriceCents?: number; availability?: AvailabilityStatus; priceCents?: number } = {};
  if (item.availability && item.availability !== product.availability) data.availability = item.availability;
  if (item.costPriceCents != null && item.costPriceCents !== product.costPriceCents) {
    data.costPriceCents = item.costPriceCents;
    await tx.priceHistory.create({
      data: { productId: product.id, field: "costPriceCents", oldValueCents: product.costPriceCents, newValueCents: item.costPriceCents, source: "supplier_sync", reason: `Synchro ${supplier.name}` },
    });
    if (!opts.silentIf?.(product.costPriceCents, item.costPriceCents)) {
      // Un prix de vente n'est JAMAIS modifié automatiquement par un changement de coût fournisseur :
      // l'exploitant est prévenu et décide (révision des prix validée dans l'administration).
      await notifyAdmins(
        {
          level: "warning",
          type: "supplier_price_change",
          title: `Prix d'achat modifié : ${product.name}`,
          body: `${(product.costPriceCents / 100).toFixed(2)} € → ${(item.costPriceCents / 100).toFixed(2)} € chez ${supplier.name}. Le prix de vente n'a pas été modifié.`,
          link: `/admin/produits/${product.id}`,
        },
        tx,
      );
    }
  }
  // Produit en ligne devenu indisponible chez le fournisseur : il ne peut plus être commandé
  // (le panier le refuse) ; l'administrateur est prévenu pour le dépublier ou le remplacer.
  if (product.status === "PUBLISHED" && (data.availability === "DISCONTINUED" || data.availability === "OUT_OF_STOCK")) {
    await notifyAdmins(
      {
        level: "warning",
        type: "supplier_product_unavailable",
        title: `${data.availability === "DISCONTINUED" ? "Produit retiré" : "Rupture"} chez ${supplier.name} : ${product.name}`,
        body: data.availability === "DISCONTINUED" ? "Le fournisseur ne propose plus ce produit. Il n'est plus commandable : dépubliez-le ou remplacez-le." : "Stock épuisé chez le fournisseur : le produit n'est plus commandable jusqu'au retour du stock.",
        link: `/admin/produits/${product.id}`,
      },
      tx,
    );
  }
  if (Object.keys(data).length) return tx.product.update({ where: { id: product.id }, data });
  return product;
}

/** Synchronisation d'un fournisseur (appelée par le worker). Journalisée dans SupplierSync. */
export async function runSupplierSync(supplierId: string, kind: "import" | "prices" | "stock", triggeredById?: string) {
  const supplier = await db.supplier.findUniqueOrThrow({ where: { id: supplierId } });
  const sync = await db.supplierSync.create({ data: { supplierId, kind, status: "RUNNING", startedAt: new Date(), triggeredById } });
  const adapter = supplierAdapter(supplier.type);
  if (!supplier.isEnabled || !adapter.configured() || !adapter.fetchCatalog) {
    const msg = !supplier.isEnabled ? "Fournisseur désactivé" : `${adapter.label} : intégration non configurée`;
    await db.supplierSync.update({ where: { id: sync.id }, data: { status: "FAILED", finishedAt: new Date(), errorMessage: msg } });
    return sync.id;
  }
  let total = 0, updated = 0, priceChanges = 0, errors = 0;
  const log: string[] = [];
  try {
    for (let page = 1; page < 1000; page++) {
      const { items, hasMore } = await adapter.fetchCatalog(supplier, page);
      for (const item of items) {
        total++;
        try {
          const r = await db.$transaction((tx) => applySupplierItem(tx, supplier, item));
          updated++;
          if (r.priceChanged) priceChanges++;
        } catch (e) {
          errors++;
          if (log.length < 100) log.push(`${item.externalSku}: ${(e as Error).message}`);
        }
      }
      if (!hasMore) break;
    }
    await db.supplierSync.update({
      where: { id: sync.id },
      data: { status: errors ? "PARTIAL" : "SUCCESS", finishedAt: new Date(), itemsTotal: total, itemsUpdated: updated, priceChanges, errorsCount: errors, log },
    });
  } catch (e) {
    logger.error({ err: e, supplierId }, "Synchronisation fournisseur en échec");
    await db.supplierSync.update({ where: { id: sync.id }, data: { status: "FAILED", finishedAt: new Date(), errorMessage: (e as Error).message, itemsTotal: total, itemsUpdated: updated, errorsCount: errors + 1, log } });
    await notifyAdmins({ level: "error", type: "supplier_sync_failed", title: `Synchronisation ${supplier.name} en échec`, body: (e as Error).message, link: `/admin/fournisseurs/${supplier.id}` });
  }
  return sync.id;
}

/**
 * Transmission automatique des commandes payées à CJ, lancée par la maintenance horaire (il n'y a pas de file Redis).
 * - rien si la transmission est désactivée ou n'a pas de date d'activation ;
 * - seulement les commandes payées après l'activation, dont les lignes CJ n'ont jamais été traitées ;
 * - bac à sable : commandes de test uniquement ; mode réel : jamais une commande de test.
 * Un échec n'est pas rejoué : la ligne change de statut et l'administrateur est alerté.
 */
export async function forwardPaidCjOrders() {
  const { orderMode, orderModeSince } = await getSetting("cj");
  if (orderMode === "off" || !orderModeSince) return { skipped: true as const, orders: 0 };
  const orders = await db.order.findMany({
    where: {
      paymentStatus: "SUCCEEDED",
      status: { in: ["PAID", "CONFIRMED", "SUPPLIER_PROCESSING"] },
      paidAt: { gte: new Date(orderModeSince) },
      isTest: orderMode === "sandbox",
      items: { some: { supplierOrderRef: null, supplierStatus: null, supplier: { type: "CJDROPSHIPPING", isEnabled: true } } },
    },
    orderBy: { paidAt: "asc" },
    select: { id: true },
    take: 20,
  });
  for (const o of orders) await placeSupplierOrders(o.id);
  return { skipped: false as const, orders: orders.length };
}

/**
 * Transmission d'une commande payée aux fournisseurs.
 * Si l'API du fournisseur n'est pas configurée, les lignes passent en « à transmettre manuellement »
 * et l'administrateur est alerté — aucune transmission n'est simulée.
 */
export async function placeSupplierOrders(orderId: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: { include: { supplier: true } } } });
  if (order.paymentStatus !== "SUCCEEDED") return;
  let manual = 0, sent = 0;
  // CJ : une seule commande CJ pour toutes les lignes CJ, et seulement si l'administrateur l'a activé.
  const cjHandled = new Set<string>();
  const cjItems = order.items.filter((i) => !i.supplierOrderRef && i.supplier?.type === "CJDROPSHIPPING" && i.supplier.isEnabled && !i.supplierStatus?.startsWith("CJ_"));
  const cjSupplier = cjItems[0]?.supplier;
  // Verrou en base : deux exécutions simultanées (webhook rejoué, relance manuelle) ne peuvent pas
  // transmettre deux fois la même commande. Seule l'exécution qui pose le statut « en cours » continue.
  const CLAIM = `CJ_TRANSMISSION_EN_COURS ${randomUUID()}`;
  const claimed =
    cjSupplier && supplierAdapter("CJDROPSHIPPING").configured()
      ? (await db.orderItem.updateMany({ where: { id: { in: cjItems.map((i) => i.id) }, supplierOrderRef: null, OR: [{ supplierStatus: null }, { NOT: { supplierStatus: { startsWith: "CJ_" } } }] }, data: { supplierStatus: CLAIM } })).count === cjItems.length
      : false;
  const release = (status: string | null) => db.orderItem.updateMany({ where: { id: { in: cjItems.map((i) => i.id) }, supplierStatus: CLAIM }, data: { supplierStatus: status } });
  if (cjSupplier && !claimed && cjItems.length && supplierAdapter("CJDROPSHIPPING").configured()) {
    // Une autre exécution transmet déjà ces lignes : on n'y touche pas (on ne libère que notre propre verrou).
    for (const i of cjItems) cjHandled.add(i.id);
    await release(null);
  }
  if (cjSupplier && claimed) {
    try {
      const res = await submitCjOrder(cjSupplier, order, cjItems);
      if (!res) await release(null);
      if (res) {
        for (const i of cjItems) cjHandled.add(i.id);
        if (res.mode === "sandbox") {
          // Test seulement : la ligne reste à transmettre pour de vrai.
          await db.orderItem.updateMany({ where: { id: { in: [...cjHandled] } }, data: { supplierStatus: `A_TRANSMETTRE_MANUELLEMENT (test CJ bac à sable ${res.externalOrderId}${res.importVat ? ` · ${res.importVat}` : ""})` } });
          manual += cjItems.length;
        } else {
          await db.orderItem.updateMany({ where: { id: { in: [...cjHandled] } }, data: { supplierOrderRef: res.externalOrderId, supplierStatus: res.status } });
          sent += cjItems.length;
          await notifyAdmins({ level: "warning", type: "supplier_order_unpaid", title: `Commande ${order.number} créée chez CJ, à payer`, body: `Commande CJ ${res.externalOrderId} créée sans paiement : réglez-la sur MyCJ pour qu'elle soit expédiée.${res.importVat ? ` ${res.importVat}.` : ""}`, link: `/admin/commandes/${order.id}` });
        }
      }
    } catch (e) {
      // Refus explicite de CJ (code d'erreur) : rien n'a été créé, la ligne passe en transmission manuelle.
      // Sans réponse (délai, réseau) : la commande a pu être créée chez CJ. On ne retente jamais
      // automatiquement, pour ne pas la créer deux fois : à vérifier sur MyCJ.
      const refused = e instanceof CjApiError && e.code !== undefined;
      if (refused) await release(null);
      else {
        await release("CJ_A_VERIFIER_SUR_MYCJ");
        for (const i of cjItems) cjHandled.add(i.id);
      }
      logger.error({ orderId: order.id, code: (e as { code?: number }).code }, "Transmission CJ en échec");
      await notifyAdmins({ level: "error", type: "supplier_order_failed", title: `Commande ${order.number} : échec de la transmission à CJ`, body: (e as Error).message, link: `/admin/commandes/${order.id}` });
    }
  }
  // AliExpress : une seule commande pour toutes les lignes AliExpress, uniquement si l'administrateur l'a activée
  // (création SANS paiement). Même verrou anti-double transmission que pour CJ.
  const aeItems = order.items.filter((i) => !i.supplierOrderRef && i.supplier?.type === "ALIEXPRESS" && i.supplier.isEnabled && !i.supplierStatus?.startsWith("AE_"));
  const aeSupplier = aeItems[0]?.supplier;
  if (aeSupplier && supplierAdapter("ALIEXPRESS").configured()) {
    const AE_CLAIM = `AE_TRANSMISSION_EN_COURS ${randomUUID()}`;
    const ids = aeItems.map((i) => i.id);
    const aeClaimed = (await db.orderItem.updateMany({ where: { id: { in: ids }, supplierOrderRef: null, OR: [{ supplierStatus: null }, { NOT: { supplierStatus: { startsWith: "AE_" } } }] }, data: { supplierStatus: AE_CLAIM } })).count === ids.length;
    const aeRelease = (status: string | null) => db.orderItem.updateMany({ where: { id: { in: ids }, supplierStatus: AE_CLAIM }, data: { supplierStatus: status } });
    if (!aeClaimed) {
      for (const id of ids) cjHandled.add(id); // une autre exécution les transmet déjà
      await aeRelease(null);
    } else {
      try {
        const res = await submitAliExpressOrder(aeSupplier, order, aeItems);
        if (!res) await aeRelease(null);
        else {
          for (const id of ids) cjHandled.add(id);
          await db.orderItem.updateMany({ where: { id: { in: ids } }, data: { supplierOrderRef: res.externalOrderId, supplierStatus: res.status } });
          sent += ids.length;
          await notifyAdmins({ level: "warning", type: "supplier_order_unpaid", title: `Commande ${order.number} créée chez AliExpress, à payer`, body: `Commande AliExpress ${res.externalOrderId} créée sans paiement : réglez-la sur AliExpress pour qu'elle soit expédiée.`, link: `/admin/commandes/${order.id}` });
        }
      } catch (e) {
        // Refus explicite (code) : rien n'a été créé → transmission manuelle. Sans réponse : la commande a pu être
        // créée, on ne retente jamais automatiquement (risque de doublon) → à vérifier sur AliExpress.
        const refused = e instanceof AliExpressApiError && e.code !== undefined && !e.transient;
        if (refused) await aeRelease(null);
        else {
          await aeRelease("AE_A_VERIFIER_SUR_ALIEXPRESS");
          for (const id of ids) cjHandled.add(id);
        }
        logger.error({ orderId: order.id, code: (e as { code?: string }).code }, "Transmission AliExpress en échec");
        await notifyAdmins({ level: "error", type: "supplier_order_failed", title: `Commande ${order.number} : échec de la transmission à AliExpress`, body: (e as Error).message, link: `/admin/commandes/${order.id}` });
      }
    }
  }
  for (const item of order.items) {
    if (item.supplierOrderRef || cjHandled.has(item.id)) continue;
    const supplier = item.supplier;
    const adapter = supplier ? supplierAdapter(supplier.type) : null;
    if (supplier && supplier.isEnabled && adapter?.configured() && adapter.placeOrder) {
      const res = await adapter.placeOrder(supplier, {
        orderNumber: order.number,
        email: order.email,
        shippingAddress: order.shippingAddress as Record<string, unknown>,
        lines: [{ externalSku: item.supplierReference ?? item.sku, quantity: item.quantity }],
      });
      await db.orderItem.update({ where: { id: item.id }, data: { supplierOrderRef: res.externalOrderId, supplierStatus: res.status } });
      sent++;
    } else {
      await db.orderItem.update({ where: { id: item.id }, data: { supplierStatus: "A_TRANSMETTRE_MANUELLEMENT" } });
      manual++;
    }
  }
  if (manual > 0) {
    await notifyAdmins({ level: "warning", type: "supplier_order_manual", title: `Commande ${order.number} : ${manual} ligne(s) à transmettre au fournisseur`, body: "Transmettez la commande puis saisissez la référence fournisseur.", link: `/admin/commandes/${order.id}` });
  }
  if (sent > 0 && manual === 0) {
    const r = await db.$transaction((tx) => transitionOrder(tx, order.id, "SUPPLIER_ORDERED", { message: "Commande transmise au fournisseur" }));
    if (r.changed) await notifyStatusChange(order.id, "SUPPLIER_ORDERED");
  }
}

/** Saisie manuelle de la référence de commande fournisseur par l'administrateur. */
export async function markSupplierOrdered(orderId: string, itemIds: string[], supplierOrderRef: string, actorId: string) {
  const res = await db.$transaction(async (tx) => {
    await tx.orderItem.updateMany({ where: { orderId, id: { in: itemIds } }, data: { supplierOrderRef, supplierStatus: "TRANSMISE" } });
    const remaining = await tx.orderItem.count({ where: { orderId, supplierOrderRef: null } });
    if (remaining === 0) return transitionOrder(tx, orderId, "SUPPLIER_ORDERED", { actorId, message: "Commande transmise au fournisseur" });
    return { changed: false };
  });
  if (res.changed) await notifyStatusChange(orderId, "SUPPLIER_ORDERED");
}

export { adapterStatus };
