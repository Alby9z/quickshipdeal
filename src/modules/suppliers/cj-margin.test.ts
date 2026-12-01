import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/db", () => ({ db: {} }));
import { customerShippingCents, estimatedMarginCents } from "./cj-curated-import";

describe("contrôle de marge CJ", () => {
  it("retire coût, transport CJ et frais Stripe du prix encaissé", () => {
    // 20,00 € encaissés sans TVA : 20,00 − 8,00 − 9,00 − (0,30 + 0,25) = 2,45 €
    expect(estimatedMarginCents(2000, 0, 800, 900)).toBe(245);
  });
  it("compte les frais de port payés par le client", () => {
    // 24,90 € encaissés : 24,90 − 8,00 − 9,00 − (0,37 + 0,25) = 7,28 €
    expect(estimatedMarginCents(2000, 0, 800, 900, 490)).toBe(728);
  });
  it("frais de port offerts au-delà du seuil", () => {
    expect(customerShippingCents({ priceCents: 490, freeAboveCents: 4900 }, 2990)).toBe(490);
    expect(customerShippingCents({ priceCents: 490, freeAboveCents: 4900 }, 4990)).toBe(0);
    expect(customerShippingCents(null, 2990)).toBe(0);
  });
});

describe("transport : variante la plus lourde", () => {
  it("choisit la variante la plus lourde", async () => {
    const { heaviestVariant } = await import("./cj-curated-import");
    expect(heaviestVariant([{ vid: "a", weightGrams: 100 }, { vid: "b", weightGrams: 450 }, { vid: "c", weightGrams: null }])?.vid).toBe("b");
    expect(heaviestVariant([])).toBeUndefined();
  });
});
