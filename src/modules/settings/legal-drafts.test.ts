import { describe, expect, it } from "vitest";
import { LEGAL_DRAFTS } from "./legal-drafts";
import { businessSchema, storeSchema, taxSchema } from "./service";

const full = {
  business: businessSchema.parse({ legalName: "Exploitant Test", legalForm: "EI", siret: "000", registeredAddress: "1 rue A", contactAddress: "2 rue B", returnAddress: "3 rue C", email: "contact@example.test", mediatorName: "Médiateur X", mediatorUrl: "https://mediateur.example" }),
  store: storeSchema.parse({}),
  tax: taxSchema.parse({ vatMode: "FRANCHISE" }),
  shipping: { priceCents: 490, freeFromCents: 4900 },
};

describe("projets de textes juridiques", () => {
  it("pré-remplis avec les vraies données : TVA, livraison 4,90 € / 49 €, médiateur, formulaire de rétractation", () => {
    const cgv = LEGAL_DRAFTS.terms!(full);
    expect(cgv).toContain("article 293 B");
    expect(cgv).toContain("4,90 €");
    expect(cgv).toContain("49,00 €");
    expect(cgv).toContain("Médiateur X");
    expect(cgv).toContain("Formulaire type de rétractation");
    expect(cgv).toContain("L217-3");
    // Seule décision commerciale restante : qui paie le retour en cas de rétractation.
    expect(cgv.match(/\[À COMPLÉTER[^\]]*\]/g)).toEqual(["[À COMPLÉTER : frais de retour : à la charge du client (à préciser, art. L221-23) ou pris en charge par la boutique]"]);
  });
  it("confidentialité : cite l'hébergeur actuel, pas l'ancien", () => {
    const privacy = LEGAL_DRAFTS.privacy!(full);
    expect(privacy).toContain("Netlify, Inc. (hébergement du site)");
    expect(privacy).not.toContain("Vercel");
  });
  it("données manquantes signalées, jamais inventées", () => {
    const empty = { ...full, business: businessSchema.parse({}), tax: taxSchema.parse({}), shipping: null };
    const cgv = LEGAL_DRAFTS.terms!(empty);
    expect(cgv).toContain("[À COMPLÉTER : régime de TVA");
    expect(cgv).toContain("[À COMPLÉTER : nom, adresse et site du médiateur");
    expect(cgv).toContain("[À COMPLÉTER : tarif de livraison actif");
    for (const k of ["returns", "shipping", "privacy", "cookies"]) expect(LEGAL_DRAFTS[k]!(empty).length).toBeGreaterThan(500);
  });
});
