import { describe, expect, it } from "vitest";
import { couponMarginCheck } from "./margin-guard";

// Article à 29,90 € TTC (24,92 € HT), achat 12 € + transport 7 € = 19 € de coût.
const line = (gross: number, over: Partial<Parameters<typeof couponMarginCheck>[0][number]> = {}) => ({
  grossAfterDiscountCents: gross, quantity: 1, vatRateBps: 2000, costCents: 1200, freightCents: 700, ...over,
});

describe("couponMarginCheck", () => {
  it("accepte une remise qui laisse une marge", () => {
    const r = couponMarginCheck([line(2690)], 490, 2000, 3180);
    expect(r.ok).toBe(true);
    expect(r.netMarginCents).toBeGreaterThan(0);
  });
  it("refuse une remise qui ferait vendre à perte", () => {
    const r = couponMarginCheck([line(2000)], 0, 2000, 2000);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("loss");
  });
  it("compte la livraison payée comme recette et la livraison offerte comme nulle", () => {
    const paid = couponMarginCheck([line(2290)], 490, 2000, 2780);
    const free = couponMarginCheck([line(2290)], 0, 2000, 2290);
    expect(paid.netMarginCents).toBeGreaterThan(free.netMarginCents);
  });
  it("refuse si le transport ou le prix d'achat est inconnu", () => {
    expect(couponMarginCheck([line(2690, { freightCents: null })], 0, 2000, 2690).reason).toBe("unknown_cost");
    expect(couponMarginCheck([line(2690, { costCents: 0 })], 0, 2000, 2690).reason).toBe("unknown_cost");
  });
  it("multiplie le coût complet par la quantité", () => {
    expect(couponMarginCheck([line(5380, { quantity: 2 })], 0, 2000, 5380).ok).toBe(true);
    expect(couponMarginCheck([line(4000, { quantity: 2 })], 0, 2000, 4000).ok).toBe(false);
  });
});
