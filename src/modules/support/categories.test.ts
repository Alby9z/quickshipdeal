import { describe, expect, it } from "vitest";
import { CONTACT_CATEGORIES, CONTACT_CATEGORY_LABELS, CONTACT_CATEGORY_VALUES, parseContactCategory } from "./categories";

describe("motifs de contact", () => {
  it("conserve les 4 motifs historiques des tickets existants", () => {
    for (const v of ["question", "complaint", "gdpr", "other"]) expect(CONTACT_CATEGORY_VALUES).toContain(v);
  });
  it("a un libellé admin pour chaque motif et des valeurs uniques", () => {
    expect(new Set(CONTACT_CATEGORY_VALUES).size).toBe(CONTACT_CATEGORIES.length);
    for (const v of CONTACT_CATEGORY_VALUES) expect(CONTACT_CATEGORY_LABELS[v]).toBeTruthy();
  });
  it("lit le motif de l'URL et ignore les valeurs inconnues", () => {
    expect(parseContactCategory("return")).toBe("return");
    expect(parseContactCategory("hack")).toBe("order");
    expect(parseContactCategory(undefined)).toBe("order");
  });
});
