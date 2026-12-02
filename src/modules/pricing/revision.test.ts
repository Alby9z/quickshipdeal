import { describe, expect, it } from "vitest";
import { breakdown, proposePrice, reliability, roundUpCommercial, stripeFee, variationBps } from "./revision";

const std = { markupBps: 1500, vatBps: 2000 };

describe("roundUpCommercial", () => {
  it("arrondit au 0,10 € supérieur moins 1 centime, jamais vers le bas", () => {
    expect(roundUpCommercial(1231)).toBe(1239);
    expect(roundUpCommercial(1239)).toBe(1239);
    expect(roundUpCommercial(1240)).toBe(1249);
    expect(roundUpCommercial(1238)).toBe(1239);
  });
});

describe("proposePrice — majoration de 15 % sur le coût complet", () => {
  it("atteint au moins +15 % sur coût complet (achat + transport + frais Stripe), TVA 20 % en plus", () => {
    const p = proposePrice(800, 450, std)!;
    const b = breakdown(p, 800, 450, std);
    expect(b.markupBps).toBeGreaterThanOrEqual(1500);
    expect(b.markupBps).toBeLessThan(1700); // reste proche de l'objectif (arrondi)
    expect(b.fullCostCents).toBe(800 + 450 + stripeFee(p));
    expect(b.netMarginCents).toBeGreaterThan(0);
  });
  it("15 % est une majoration, pas 15 € ni une marge de 15 % sur le prix", () => {
    const p = proposePrice(1000, 0, { markupBps: 1500, vatBps: 0 })!;
    // Sans TVA : prix ≈ (10 € + frais) × 1,15, bien loin de 25 € (×2,5) ou de 10 € + 15 €.
    expect(p).toBeGreaterThan(1150);
    expect(p).toBeLessThan(1250);
    const b = breakdown(p, 1000, 0, { vatBps: 0 });
    expect(b.marginRateBps).toBeLessThan(b.markupBps); // taux de marge nette < majoration
  });
  it("en franchise, aucun prix n'inclut de TVA", () => {
    const withVat = proposePrice(800, 450, std)!;
    const franchise = proposePrice(800, 450, { markupBps: 1500, vatBps: 0 })!;
    expect(franchise).toBeLessThan(withVat);
  });
  it("ne propose rien quand un coût est inconnu", () => {
    expect(proposePrice(null, 400, std)).toBeNull();
    expect(proposePrice(0, 400, std)).toBeNull();
    expect(proposePrice(800, null, std)).toBeNull();
  });
  it("ne propose jamais une vente à perte, livraison offerte comprise", () => {
    for (const cost of [50, 199, 512, 1999, 4321, 12000]) {
      for (const freight of [0, 199, 650, 1800]) {
        const p = proposePrice(cost, freight, std)!;
        expect(breakdown(p, cost, freight, std).netMarginCents).toBeGreaterThan(0);
      }
    }
  });
  it("prend en compte les frais fixes connus", () => {
    const a = proposePrice(800, 450, std)!;
    const b = proposePrice(800, 450, { ...std, extraCents: 100 })!;
    expect(b).toBeGreaterThan(a);
  });
});

describe("reliability", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  it("une valeur ancienne ou jamais synchronisée n'est pas un prix actuel : à vérifier", () => {
    const old = new Date("2026-10-01T00:00:00Z");
    expect(reliability({ costCents: 500, freightCents: 300, costSyncedAt: old, freightAt: now }, now).level).toBe("a_verifier");
    expect(reliability({ costCents: 500, freightCents: 300, costSyncedAt: null, freightAt: now }, now).issues).toContain("Coût CJ jamais synchronisé");
    expect(reliability({ costCents: 500, freightCents: 300, costSyncedAt: null, freightAt: now, noSupplierRef: true }, now).issues).toEqual(["Aucune référence CJ rattachée"]);
  });
  it("signale les coûts manquants", () => {
    expect(reliability({ costCents: null, freightCents: 300, costSyncedAt: now, freightAt: now }, now)).toEqual({ level: "a_verifier", issues: ["Prix d'achat CJ inconnu"] });
    expect(reliability({ costCents: 500, freightCents: null, costSyncedAt: now, freightAt: now }, now).level).toBe("a_verifier");
  });
  it("données récentes et complètes = fiable", () => {
    expect(reliability({ costCents: 500, freightCents: 300, costSyncedAt: now, freightAt: now }, now)).toEqual({ level: "fiable", issues: [] });
  });
  it("données anciennes ou variante sans coût = moyenne", () => {
    const fiveDays = new Date("2026-11-27T10:00:00Z");
    expect(reliability({ costCents: 500, freightCents: 300, costSyncedAt: fiveDays, freightAt: now }, now).level).toBe("moyenne");
    expect(reliability({ costCents: 500, freightCents: 300, costSyncedAt: now, freightAt: now, variantCostMissing: true }, now).level).toBe("moyenne");
  });
});

it("variationBps", () => {
  expect(variationBps(2000, 1500)).toBe(-2500);
  expect(variationBps(0, 1500)).toBe(0);
});
