import { describe, expect, it } from "vitest";
import { BRAND_SUFFIX, categoryTitle, clip, DESC_MAX, fitDescription, fitTitle, markdownToText, PRODUCT_COMPLEMENT, TITLE_MAX } from "./seo-text";

describe("fitTitle", () => {
  it("garde le suffixe de marque quand il tient dans 60 caractères", () => {
    expect(fitTitle("Gamelle en céramique")).toBe("Gamelle en céramique");
  });
  it("retire le suffixe quand le titre complet dépasserait 60 caractères", () => {
    const name = "Brosse nettoyante visage chauffante en silicone";
    expect((name + BRAND_SUFFIX).length).toBeGreaterThan(TITLE_MAX);
    expect(fitTitle(name)).toEqual({ absolute: name });
  });
  it("normalise les espaces", () => {
    expect(fitTitle("  Montre   étanche ")).toBe("Montre étanche");
  });
});

describe("fitDescription", () => {
  it("complète une description courte et reste sous 160 caractères", () => {
    const d = fitDescription("Laisse rétractable automatique en nylon, 4 m (S) ou 5 m (L).", PRODUCT_COMPLEMENT)!;
    expect(d.startsWith("Laisse rétractable automatique")).toBe(true);
    expect(d).toContain("Paiement sécurisé");
    expect(d.length).toBeGreaterThanOrEqual(110);
    expect(d.length).toBeLessThanOrEqual(DESC_MAX);
  });
  it("ajoute un point avant le complément si la phrase n'en a pas", () => {
    expect(fitDescription("Étagère de douche sans perçage", "Livraison suivie.")).toBe("Étagère de douche sans perçage. Livraison suivie.");
  });
  it("ne touche pas une description déjà assez longue", () => {
    const t = "a".repeat(50) + " " + "b".repeat(70);
    expect(fitDescription(t, PRODUCT_COMPLEMENT)).toBe(t);
  });
  it("coupe une description trop longue sur une fin de mot", () => {
    const d = fitDescription("mot ".repeat(80), "")!;
    expect(d.length).toBeLessThanOrEqual(DESC_MAX);
    expect(d.endsWith("mot…")).toBe(true);
  });
  it("utilise le complément seul si la description est vide", () => {
    expect(fitDescription(null, PRODUCT_COMPLEMENT)).toBe(PRODUCT_COMPLEMENT);
    expect(fitDescription(undefined, "")).toBeUndefined();
  });
});

describe("markdownToText / clip", () => {
  it("retire titres, liens et emphases", () => {
    expect(markdownToText("# Titre\n\nNous **livrons** en [France](/livraison).\n- vite")).toBe("Nous livrons en France. vite");
  });
  it("ignore le texte provisoire entre crochets", () => {
    expect(markdownToText("QuickShipDeals est une boutique. [À COMPLÉTER : historique] Notre mission")).toBe("QuickShipDeals est une boutique. Notre mission");
  });
  it("clip ne dépasse jamais la limite", () => {
    expect(clip("x ".repeat(200), 155).length).toBeLessThanOrEqual(155);
  });
});

describe("categoryTitle", () => {
  it("complète un nom de catégorie trop court sans dépasser 60 caractères", () => {
    const t = categoryTitle("Bijoux");
    expect(typeof t).toBe("string");
    expect((t as string).startsWith("Bijoux")).toBe(true);
    expect((t as string).length + BRAND_SUFFIX.length).toBeLessThanOrEqual(TITLE_MAX);
    expect((t as string).length + BRAND_SUFFIX.length).toBeGreaterThanOrEqual(40);
  });
  it("garde tel quel un nom déjà assez long", () => {
    expect(categoryTitle("Accessoires de sport et de musculation")).toBe("Accessoires de sport et de musculation");
  });
});
