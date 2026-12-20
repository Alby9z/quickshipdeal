import { describe, expect, it } from "vitest";
import { effectiveMarginRule, estimatedMarginCents, evaluateSupplierOffer, MIN_MARGIN_CENTS } from "./supplier-margin";
import { priceFromMarginRule } from "./pricing";
import { netOf, stripeFee } from "./revision";

const CJ_RULE = { type: "percent", value: 15000 }; // ×2,5 HT, règle réelle de la fiche CJ

describe("moteur de marge commun", () => {
  it("formule identique à l'ancienne formule CJ (HT − coût − transport − Stripe 1,5 % + 0,25 €)", () => {
    for (const [price, vat, cost, freight, ship] of [[2000, 0, 800, 900, 0], [2490, 2000, 750, 400, 490], [1990, 2000, 600, 350, 0]] as const) {
      const paid = price + ship;
      const legacy = Math.round((paid * 10_000) / (10_000 + vat)) - cost - freight - (Math.round((paid * 150) / 10_000) + 25);
      expect(estimatedMarginCents(price, vat, cost, freight, ship)).toBe(legacy);
      expect(netOf(paid, vat) - cost - freight - stripeFee(paid)).toBe(legacy);
    }
  });
  it("prix conseillé = règle du fournisseur (×2,5 HT, TVA 20 %, arrondi x,90) et contrôle sur la variante la moins rentable", () => {
    const r = evaluateSupplierOffer({ variantCostsCents: [980, 1040], freightCents: 250, rule: CJ_RULE, vatBps: 2000 });
    expect(r.ok).toBe(true);
    expect(r.lines.map((l) => l.priceCents)).toEqual([priceFromMarginRule(980, CJ_RULE, 2000), priceFromMarginRule(1040, CJ_RULE, 2000)]);
    expect(r.lines.map((l) => l.priceCents)).toEqual([2990, 3190]);
    expect(r.worst!.marginCents).toBe(Math.min(...r.lines.map((l) => l.marginCents)));
  });
  it("refuse une vente à perte une fois le transport compté (livraison offerte)", () => {
    const r = evaluateSupplierOffer({ variantCostsCents: [300], freightCents: 600, rule: CJ_RULE, vatBps: 2000 });
    expect(r.ok).toBe(false);
    expect(r.worst!.marginCents).toBeLessThan(MIN_MARGIN_CENTS);
    if (!r.ok) expect(r.reason).toMatch(/^marge insuffisante après transport/);
  });
  it("aucune règle : refus", () => {
    expect(evaluateSupplierOffer({ variantCostsCents: [500], freightCents: 0, rule: { type: "none", value: 0 }, vatBps: 0 }).ok).toBe(false);
  });
  it("un fournisseur sans règle hérite de celle de CJ, jamais d'une grille à part", () => {
    expect(effectiveMarginRule({ type: "none", value: 0 }, CJ_RULE)).toEqual(CJ_RULE);
    expect(effectiveMarginRule({ type: "percent", value: 15000 }, CJ_RULE)).toEqual(CJ_RULE);
    expect(effectiveMarginRule({ type: "none", value: 0 }, null)).toEqual({ type: "none", value: 0 });
  });
});
