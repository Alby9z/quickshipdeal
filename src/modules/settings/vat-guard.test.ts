import { describe, expect, it } from "vitest";
import { vatModeChangeError } from "./service";

describe("changement de régime de TVA", () => {
  it("n'exige rien si le régime ne change pas", () => {
    expect(vatModeChangeError("UNCONFIGURED", "UNCONFIGURED", "", "")).toBeNull();
  });
  it("exige le numéro de TVA pour passer en TVA collectée", () => {
    expect(vatModeChangeError("UNCONFIGURED", "STANDARD", "", "CONFIRMER")).toMatch(/numéro de TVA/);
  });
  it("exige la confirmation écrite", () => {
    expect(vatModeChangeError("UNCONFIGURED", "STANDARD", "FR55981011810", "")).toMatch(/CONFIRMER/);
    expect(vatModeChangeError("UNCONFIGURED", "STANDARD", "FR55981011810", "confirmer")).toBeNull();
    expect(vatModeChangeError("STANDARD", "FRANCHISE", "", "CONFIRMER")).toBeNull();
  });
});
