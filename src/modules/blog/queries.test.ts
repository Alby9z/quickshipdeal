import { describe, expect, it } from "vitest";
import { productSlugsInContent, readingMinutes, shopCategoryInContent } from "./queries";

describe("blog : liens produits", () => {
  it("extrait les slugs produits sans doublon et la catégorie boutique", () => {
    const md = "Voir [le harnais](/produit/harnais-chien-anti-traction) et [la gamelle](https://quickshipdeals.vercel.app/produit/gamelle-lente) puis encore [le harnais](/produit/harnais-chien-anti-traction). Rayon : [Chiens](/categorie/animaux-chiens).";
    expect(productSlugsInContent(md)).toEqual(["harnais-chien-anti-traction", "gamelle-lente"]);
    expect(shopCategoryInContent(md)).toBe("animaux-chiens");
    expect(shopCategoryInContent("rien")).toBeNull();
  });
  it("temps de lecture", () => {
    expect(readingMinutes("mot ".repeat(1000))).toBe(4);
    expect(readingMinutes("court")).toBe(1);
  });
});
