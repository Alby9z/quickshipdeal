import { describe, expect, it } from "vitest";
import { frenchVariantLabel } from "./variant-labels";

describe("libellés de variantes CJ en français", () => {
  it("traduit couleurs et tailles", () => {
    expect(frenchVariantLabel({ Color: "Light blue", Size: "S" }, "x")).toBe("Bleu clair / S");
    expect(frenchVariantLabel({ Color: "Black", Size: "100 pounds" }, "x")).toBe("Noir / 100 livres");
  });
  it("garde le terme inconnu et le repli", () => {
    expect(frenchVariantLabel({ Variante: "Pompom" }, "x")).toBe("Pompom");
    expect(frenchVariantLabel({}, "Repli")).toBe("Repli");
  });
});

describe("prises électriques", () => {
  it("repère les prises hors Europe", async () => {
    const { hasForeignPlug } = await import("./variant-labels");
    expect(hasForeignPlug({ Color: "Silver", "Electrical outlet": "UK" })).toBe(true);
    expect(hasForeignPlug({ Size: "EU", Color: "Black" })).toBe(false);
  });
});
