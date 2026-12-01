import { describe, expect, it } from "vitest";
import { prefilter, titleFingerprint } from "./cj-discovery";
import { isCjQuotaExhausted, isRemovedAtCj } from "./cj-sync";

const base = { pid: "1", name: "Dog Harness Reflective", sku: "X", image: "https://img/x.jpg", priceUsdCents: 800, categoryId: null, inventory: 50 };
const opts = { minCents: 400, maxCents: 6000 };

describe("pré-filtre de l'enrichissement CJ", () => {
  it("retient un produit correct", () => expect(prefilter(base, "animaux-chiens", opts)).toBeNull());
  it("écarte un produit trop bon marché (transport non couvert)", () => expect(prefilter({ ...base, priceUsdCents: 150 }, "animaux-chiens", opts)).toMatch(/trop bas/));
  it("écarte sans photo ou en rupture", () => {
    expect(prefilter({ ...base, image: null }, "animaux-chiens", opts)).toMatch(/photo/);
    expect(prefilter({ ...base, inventory: 0 }, "animaux-chiens", opts)).toMatch(/rupture/);
  });
  it("écarte les marques protégées et produits hors charte", () => {
    expect(prefilter({ ...base, name: "Case for AirPods Pro" }, "high-tech-audio-et-accessoires", opts)).toMatch(/marque/);
    expect(prefilter({ ...base, name: "Folding Knife Outdoor" }, "sport-activites-exterieures", opts)).toMatch(/charte/);
  });
  it("écarte les articles pour enfants hors univers enfants, mais pas dans l'univers enfants", () => {
    expect(prefilter({ ...base, name: "Kids Backpack Cartoon" }, "mode-sacs-et-bagagerie", opts)).toMatch(/enfants/);
    expect(prefilter({ ...base, name: "Kids Backpack Cartoon" }, "enfants-accessoires-pour-enfants", opts)).toBeNull();
  });
  it("repère les quasi-doublons par empreinte de titre", () => {
    expect(titleFingerprint("Reflective Dog Harness, No Pull!")).toBe(titleFingerprint("No Pull Reflective Dog Harness"));
  });
});

describe("produit retiré chez CJ", () => {
  it("reconnaît les messages de suppression", () => {
    expect(isRemovedAtCj("Product does not exist")).toBe(true);
    expect(isRemovedAtCj("The product has been removed from shelves")).toBe(true);
    expect(isRemovedAtCj("CJ injoignable : timeout")).toBe(false);
    expect(isRemovedAtCj("Too many requests")).toBe(false);
  });
});

describe("quota quotidien CJ", () => {
  it("reconnaît l'épuisement du quota sans le confondre avec un produit retiré", () => {
    const msg = "Insufficient API points. Used today: 95520, Remaining: 0, Reset tomorrow";
    expect(isCjQuotaExhausted(msg)).toBe(true);
    expect(isRemovedAtCj(msg)).toBe(false);
    expect(isCjQuotaExhausted("Too Many Requests, QPS limit is 1 time/1second")).toBe(false);
  });
});
