import "server-only";
import type { Order, OrderItem, Supplier } from "@prisma/client";
import { db } from "@/lib/db";
import { cjRequest, CjApiError } from "@/integrations/cj/client";
import { getSetting } from "@/modules/settings/service";

/**
 * Transmission d'une commande payée à CJdropshipping (POST /shopping/order/createOrderV2).
 *
 * DÉSACTIVÉE PAR DÉFAUT (réglage cj.orderMode = "off"). Deux autres modes, choisis par l'administrateur :
 * - "sandbox" : isSandbox=1, CJ simule la commande (aucun paiement, aucune expédition) ;
 * - "live_unpaid" : payType=3, CJ crée la commande SANS la payer ; le paiement se fait ensuite sur MyCJ.
 * Aucun mode ne déclenche de paiement chez CJ (payType 2 = prélèvement du solde n'est jamais utilisé).
 */
export type CjOrderMode = "off" | "sandbox" | "live_unpaid";

const COUNTRY_NAMES: Record<string, string> = {
  FR: "France", BE: "Belgium", LU: "Luxembourg", CH: "Switzerland", MC: "Monaco", DE: "Germany",
  ES: "Spain", IT: "Italy", NL: "Netherlands", PT: "Portugal", AT: "Austria", IE: "Ireland",
};

type Address = { firstName?: string; lastName?: string; company?: string; line1?: string; line2?: string; postalCode?: string; city?: string; country?: string; phone?: string };

export type CjOrderLine = { item: OrderItem; vid: string };

/** Retrouve la variante CJ (vid) de chaque ligne à partir des références fournisseur liées. */
export async function resolveCjLines(supplier: Supplier, items: OrderItem[]) {
  const lines: CjOrderLine[] = [];
  const unresolved: OrderItem[] = [];
  for (const item of items) {
    const sp = await db.supplierProduct.findFirst({
      where: {
        supplierId: supplier.id,
        externalId: { not: null },
        ...(item.variantId ? { variantId: item.variantId } : { productId: item.productId ?? "__none__", variantId: null }),
      },
      select: { externalId: true },
    });
    if (sp?.externalId) lines.push({ item, vid: sp.externalId });
    else unresolved.push(item);
  }
  return { lines, unresolved };
}

/** Transporteur le moins cher proposé par CJ pour ces variantes (POST /logistic/freightCalculate). */
async function cheapestLogistic(from: string, to: string, lines: CjOrderLine[]) {
  const options = await cjRequest<{ logisticName: string; logisticPrice: number; logisticAging?: string }[]>("/logistic/freightCalculate", {
    method: "POST",
    body: { startCountryCode: from, endCountryCode: to, products: lines.map((l) => ({ vid: l.vid, quantity: l.item.quantity })) },
  });
  const best = (options ?? []).filter((o) => o.logisticName).sort((a, b) => Number(a.logisticPrice) - Number(b.logisticPrice))[0];
  if (!best) throw new CjApiError(`Aucun transporteur CJ disponible de ${from} vers ${to} pour ces produits.`);
  return best.logisticName;
}

export function buildCjOrderBody(order: Pick<Order, "number" | "email" | "shippingAddress">, lines: CjOrderLine[], opts: { mode: Exclude<CjOrderMode, "off">; logisticName: string; fromCountryCode: string }) {
  const a = (order.shippingAddress ?? {}) as Address;
  const country = a.country ?? "";
  if (!COUNTRY_NAMES[country]) throw new CjApiError(`Pays de livraison non pris en charge pour CJ : ${country || "inconnu"}`);
  return {
    orderNumber: order.number,
    shippingCountryCode: country,
    shippingCountry: COUNTRY_NAMES[country],
    // CJ exige une « province » ; les adresses de la boutique n'en ont pas : on reprend la ville.
    shippingProvince: a.city ?? "",
    shippingCity: a.city ?? "",
    shippingZip: a.postalCode ?? "",
    shippingAddress: a.line1 ?? "",
    shippingAddress2: [a.line2, a.company].filter(Boolean).join(", ") || undefined,
    shippingCustomerName: [a.firstName, a.lastName].filter(Boolean).join(" "),
    shippingPhone: a.phone || undefined,
    email: order.email,
    logisticName: opts.logisticName,
    fromCountryCode: opts.fromCountryCode,
    payType: 3, // création seule : ni panier, ni confirmation, ni paiement
    isSandbox: opts.mode === "sandbox" ? 1 : 0,
    products: lines.map((l) => ({ vid: l.vid, quantity: l.item.quantity, storeLineItemId: l.item.id })),
  };
}

/**
 * Envoie les lignes CJ d'une commande. Une seule commande CJ par commande boutique
 * (CJ refuse un numéro déjà utilisé : la transmission ne peut pas être doublée).
 * Retourne null si la transmission est désactivée.
 */
export async function submitCjOrder(supplier: Supplier, order: Order, items: OrderItem[]) {
  const { orderMode, fromCountryCode } = await getSetting("cj");
  if (orderMode === "off") return null;
  // Une commande de test ne crée jamais de vraie commande CJ (seul le bac à sable reste possible).
  if (order.isTest && orderMode !== "sandbox") throw new CjApiError("Commande de test : transmission réelle à CJ refusée.", -1); // code = refus avant tout appel CJ
  const { lines, unresolved } = await resolveCjLines(supplier, items);
  if (unresolved.length) throw new CjApiError(`Variante CJ introuvable pour : ${unresolved.map((i) => i.sku).join(", ")}`);
  const country = ((order.shippingAddress ?? {}) as Address).country ?? "";
  const logisticName = await cheapestLogistic(fromCountryCode, country, lines);
  const body = buildCjOrderBody(order, lines, { mode: orderMode, logisticName, fromCountryCode });
  const data = await cjRequest<{ orderId?: string; orderStatus?: string }>("/shopping/order/createOrderV2", { method: "POST", body });
  if (!data?.orderId) throw new CjApiError("CJ n'a pas renvoyé de numéro de commande.");
  return { externalOrderId: data.orderId, status: orderMode === "sandbox" ? "CJ_BAC_A_SABLE" : `CJ_${data.orderStatus || "CREEE_NON_PAYEE"}`, mode: orderMode };
}
