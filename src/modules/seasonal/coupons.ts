import { computeTotals, type CouponInput } from "@/modules/cart/totals";
import { couponMarginCheck } from "@/modules/cart/margin-guard";

/**
 * Codes promo de Noël proposés. Ils sont créés DÉSACTIVÉS : l'exploitant les relit puis les active.
 * Quel que soit le code, le panier refuse toute remise qui ferait vendre à perte (voir cart/margin-guard).
 */
export const CHRISTMAS_COUPONS: (CouponInput & { description: string; maxUsesPerCustomer: number })[] = [
  { code: "NOEL5", type: "FIXED", value: 500, minSubtotalCents: 4900, maxUsesPerCustomer: 1, description: "Noël : 5 € offerts dès 49 € d'achat (1 fois par client)" },
  { code: "NOEL10", type: "PERCENT", value: 1000, minSubtotalCents: 7900, maxUsesPerCustomer: 1, description: "Noël : −10 % dès 79 € d'achat (1 fois par client)" },
  { code: "LIVRAISONNOEL", type: "FREE_SHIPPING", value: 0, minSubtotalCents: 2500, maxUsesPerCustomer: 1, description: "Noël : livraison offerte dès 25 € (au lieu de 49 €)" },
];

export type SimProduct = { id: string; name: string; priceCents: number; costCents: number; freightCents: number | null; vatRateBps: number };
export type CouponSimulation = { total: number; ok: number; loss: number; unknown: number; worst: { name: string; marginCents: number }[] };

/**
 * Simulation sur le catalogue publié : pour chaque produit, un panier de ce seul produit
 * (quantité minimale pour atteindre le panier minimum du code) avec le code appliqué.
 * « loss » = le panier refusera le code pour ce produit seul ; « unknown » = coût ou transport inconnu (code refusé).
 */
export function simulateCoupon(coupon: CouponInput, products: SimProduct[], shipping: { priceCents: number; freeAboveCents: number | null }, shippingVatBps: number): CouponSimulation {
  const res: CouponSimulation = { total: products.length, ok: 0, loss: 0, unknown: 0, worst: [] };
  const margins: { name: string; marginCents: number }[] = [];
  for (const p of products) {
    if (p.priceCents <= 0) { res.unknown++; continue; }
    const qty = Math.min(20, Math.max(1, Math.ceil((coupon.minSubtotalCents ?? 0) / p.priceCents)));
    const t = computeTotals([{ key: p.id, unitCents: p.priceCents, quantity: qty, vatRateBps: p.vatRateBps, costCents: p.costCents }], coupon, shipping, shippingVatBps);
    const check = couponMarginCheck(
      [{ grossAfterDiscountCents: p.priceCents * qty - (t.lineDiscounts[p.id] ?? 0), quantity: qty, vatRateBps: p.vatRateBps, costCents: p.costCents, freightCents: p.freightCents }],
      t.shippingCents, shippingVatBps, t.totalCents,
    );
    if (check.reason === "unknown_cost") res.unknown++;
    else if (check.ok) res.ok++;
    else { res.loss++; margins.push({ name: p.name, marginCents: check.netMarginCents }); }
  }
  res.worst = margins.sort((a, b) => a.marginCents - b.marginCents).slice(0, 5);
  return res;
}
