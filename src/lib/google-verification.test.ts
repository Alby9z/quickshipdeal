import { describe, expect, it } from "vitest";
import { googleVerificationTokens, QUICKSHIPDEALS_SEARCH_CONSOLE_VERIFICATION } from "./google-verification";

describe("Search Console QuickShipDeals", () => {
  it("inclut le jeton de vérification HTML même en l'absence de variable", () => {
    expect(googleVerificationTokens()).toEqual([QUICKSHIPDEALS_SEARCH_CONSOLE_VERIFICATION]);
    expect(googleVerificationTokens("  ")).toEqual([QUICKSHIPDEALS_SEARCH_CONSOLE_VERIFICATION]);
  });
  it("conserve le jeton existant et évite les doublons", () => {
    expect(googleVerificationTokens("  existing-token  ")).toEqual(["existing-token", QUICKSHIPDEALS_SEARCH_CONSOLE_VERIFICATION]);
    expect(googleVerificationTokens(QUICKSHIPDEALS_SEARCH_CONSOLE_VERIFICATION)).toEqual([QUICKSHIPDEALS_SEARCH_CONSOLE_VERIFICATION]);
  });
});
