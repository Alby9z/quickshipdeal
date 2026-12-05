import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DIAGNOSTIC_HEADER, diagnosticAllowed } from "./diagnostic-auth";

const KEY = "cle-de-test-uniquement-0123456789";
const HASH = createHash("sha256").update(KEY).digest("hex");
const req = (headers: Record<string, string> = {}, query = "") => new Request(`http://localhost/api/diagnostic/x${query}`, { headers });

describe("accès aux routes de diagnostic", () => {
  it("Preview + bonne clé dans l'en-tête : autorisé", () => {
    expect(diagnosticAllowed(req({ [DIAGNOSTIC_HEADER]: KEY }), HASH, "preview")).toBe(true);
  });
  it("jamais en production ni en local, même avec la bonne clé", () => {
    expect(diagnosticAllowed(req({ [DIAGNOSTIC_HEADER]: KEY }), HASH, "production")).toBe(false);
    expect(diagnosticAllowed(req({ [DIAGNOSTIC_HEADER]: KEY }), HASH, undefined)).toBe(false);
  });
  it("la clé dans l'URL n'est plus acceptée", () => {
    expect(diagnosticAllowed(req({}, `?key=${KEY}`), HASH, "preview")).toBe(false);
  });
  it("mauvaise clé, clé absente ou empreinte invalide : refusé", () => {
    expect(diagnosticAllowed(req({ [DIAGNOSTIC_HEADER]: "autre" }), HASH, "preview")).toBe(false);
    expect(diagnosticAllowed(req(), HASH, "preview")).toBe(false);
    expect(diagnosticAllowed(req({ [DIAGNOSTIC_HEADER]: KEY }), "pas-hex", "preview")).toBe(false);
  });
});
