import "server-only";
import type { Order, OrderItem, Supplier } from "@prisma/client";
import { db } from "@/lib/db";
import { aeRequest, AliExpressApiError } from "@/integrations/aliexpress/client";
import { list } from "@/integrations/aliexpress/parse";
import { getSetting } from "@/modules/settings/service";

/**
 * Transmission d'une commande payée à AliExpress (aliexpress.ds.order.create).
 *
 * DÉSACTIVÉE PAR DÉFAUT (réglage aliexpress.orderMode = "off"). Seul autre mode : "live_unpaid",
 * commande créée SANS paiement (try_to_pay = false) : AliExpress ne prélève rien, l'exploitant règle
 * ensuite la commande sur AliExpress. Aucun paiement automatique n'est jamais déclenché.
 * Une commande de test (isTest) n'est jamais transmise.
 */
type Address = { firstName?: string; lastName?: string; company?: string; line1?: string; line2?: string; postalCode?: string; city?: string; country?: string; phone?: string };

export type AeOrderLine = { item: OrderItem; productId: string; skuAttr: string; logisticsService?: string | null };

const DIAL: Record<string, string> = { FR: "+33", BE: "+32", LU: "+352", MC: "+377", DE: "+49", ES: "+34", IT: "+39", NL: "+31", PT: "+351", AT: "+43", IE: "+353" };

/** Téléphone → { phone_country: "+33", mobile_no: "612345678" }. */
export function splitPhone(raw: string | undefined, country: string) {
  const dial = DIAL[country] ?? "+33";
  let d = (raw ?? "").replace(/\D/g, "");
  const code = dial.slice(1);
  if ((raw ?? "").trim().startsWith("+") || d.startsWith("00")) d = d.replace(/^00/, "").replace(new RegExp(`^${code}`), "");
  d = d.replace(/^0/, "");
  return { phone_country: dial, mobile_no: d };
}

export function buildAeOrderRequest(order: Pick<Order, "number" | "shippingAddress">, lines: AeOrderLine[]) {
  const a = (order.shippingAddress ?? {}) as Address;
  const country = a.country ?? "";
  if (!DIAL[country]) throw new AliExpressApiError(`Pays de livraison non pris en charge pour AliExpress : ${country || "inconnu"}`, "LOCAL_REFUSAL");
  const name = [a.firstName, a.lastName].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  return {
    out_order_id: order.number,
    logistics_address: {
      address: a.line1 ?? "",
      address2: [a.line2, a.company].filter(Boolean).join(", ") || undefined,
      city: a.city ?? "",
      // AliExpress demande une « province » ; les adresses de la boutique n'en ont pas : on reprend la ville (comme pour CJ).
      province: a.city ?? "",
      country,
      zip: (a.postalCode ?? "").replace(/\s/g, ""),
      contact_person: name,
      full_name: name,
      ...splitPhone(a.phone, country),
      locale: "fr_FR",
    },
    product_items: lines.map((l) => ({
      product_id: Number(l.productId),
      product_count: l.item.quantity,
      sku_attr: l.skuAttr,
      ...(l.logisticsService ? { logistics_service_name: l.logisticsService } : {}),
      order_memo: `QuickShipDeals ${order.number}`,
    })),
  };
}

/** Retrouve produit / sku_attr AliExpress de chaque ligne à partir des références fournisseur liées. */
export async function resolveAeLines(supplier: Supplier, items: OrderItem[]) {
  const lines: AeOrderLine[] = [];
  const unresolved: OrderItem[] = [];
  for (const item of items) {
    const sp = await db.supplierProduct.findFirst({
      where: { supplierId: supplier.id, externalProductId: { not: null }, ...(item.variantId ? { variantId: item.variantId } : { productId: item.productId ?? "__none__", variantId: null }) },
      select: { externalProductId: true, rawData: true },
    });
    const skuAttr = (sp?.rawData as { skuAttr?: string } | null)?.skuAttr;
    if (sp?.externalProductId && skuAttr != null) lines.push({ item, productId: sp.externalProductId, skuAttr });
    else unresolved.push(item);
  }
  return { lines, unresolved };
}

export function parseAeOrderCreate(data: Record<string, unknown>) {
  const resp = (data.aliexpress_ds_order_create_response ?? {}) as Record<string, unknown>;
  const result = (resp.result ?? {}) as Record<string, unknown>;
  const ids = list(result.order_list).map(String);
  const flat = Array.isArray((result.order_list as { number?: unknown })?.number) ? ((result.order_list as { number: unknown[] }).number.map(String)) : ids;
  const ok = result.is_success === true || result.is_success === "true";
  return { ok: ok && flat.length > 0, orderIds: flat, error: [result.error_code, result.error_msg].filter(Boolean).join(" : ") || null };
}

/** Envoie les lignes AliExpress d'une commande (sans paiement). null si la transmission est désactivée. */
export async function submitAliExpressOrder(supplier: Supplier, order: Order, items: OrderItem[]) {
  const { orderMode } = await getSetting("aliexpress");
  if (orderMode === "off") return null;
  if (order.isTest) throw new AliExpressApiError("Commande de test : transmission réelle à AliExpress refusée.", "LOCAL_REFUSAL");
  const { lines, unresolved } = await resolveAeLines(supplier, items);
  if (unresolved.length) throw new AliExpressApiError(`Variante AliExpress introuvable pour : ${unresolved.map((i) => i.sku).join(", ")}`, "LOCAL_REFUSAL");
  const data = await aeRequest("aliexpress.ds.order.create", {
    param_place_order_request4_open_api_d_t_o: buildAeOrderRequest(order, lines),
    ds_extend_request: { payment: { pay_currency: "EUR", try_to_pay: "false" } },
  });
  const r = parseAeOrderCreate(data);
  if (!r.ok) throw new AliExpressApiError(r.error ?? "AliExpress n'a pas renvoyé de numéro de commande.", "ORDER_REFUSED");
  return { externalOrderId: r.orderIds.join(","), status: "AE_CREEE_NON_PAYEE" };
}
