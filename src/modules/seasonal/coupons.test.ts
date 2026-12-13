import { describe, expect, it } from "vitest";
import { CHRISTMAS_COUPONS, simulateCoupon } from "./coupons";

const shipping = { priceCents: 490, freeAboveCents: 4900 };
const products = [
  // Marge confortable : 39,90 € TTC pour 15 € + 6 € de coût.
  { id: "a", name: "Confortable", priceCents: 3990, costCents: 1500, freightCents: 600, vatRateBps: 2000 },
  // Marge très serrée : 24,90 € TTC pour 14 € + 5,50 € de coût.
  { id: "b", name: "Serré", priceCents: 2490, costCents: 1400, freightCents: 550, vatRateBps: 2000 },
  { id: "c", name: "Inconnu", priceCents: 2990, costCents: 1000, freightCents: null, vatRateBps: 2000 },
];

describe("simulateCoupon", () => {
  it("classe chaque produit : rentable, à perte (code refusé) ou coût inconnu", () => {
    const noel10 = CHRISTMAS_COUPONS.find((c) => c.code === "NOEL10")!;
    const r = simulateCoupon(noel10, products, shipping, 2000);
    expect(r.total).toBe(3);
    expect(r.unknown).toBe(1);
    expect(r.ok + r.loss).toBe(2);
    expect(r.loss).toBe(1);
    expect(r.worst[0]?.name).toBe("Serré");
  });
  it("les codes de Noël sont définis avec un panier minimum et une utilisation par client", () => {
    for (const c of CHRISTMAS_COUPONS) {
      expect(c.minSubtotalCents).toBeGreaterThan(0);
      expect(c.maxUsesPerCustomer).toBe(1);
    }
  });
});
