import { describe, expect, it } from "vitest";
import { EDITORIAL_CATEGORIES, EDITORIAL_POSTS } from "./editorial";
import { productSlugsInContent, shopCategoryInContent } from "./queries";

describe("articles éditoriaux", () => {
  it("chaque article cite des produits, renvoie vers un rayon et a des métadonnées SEO raisonnables", () => {
    const slugs = new Set<string>();
    for (const p of EDITORIAL_POSTS) {
      expect(slugs.has(p.slug)).toBe(false);
      slugs.add(p.slug);
      expect(EDITORIAL_CATEGORIES.map((c) => c.slug)).toContain(p.category);
      expect(productSlugsInContent(p.content).length).toBeGreaterThanOrEqual(5);
      expect(shopCategoryInContent(p.content)).toBeTruthy();
      expect(p.seoTitle.length).toBeLessThanOrEqual(70);
      expect(p.seoDescription.length).toBeLessThanOrEqual(160);
      expect(p.content).not.toMatch(/garanti|guérit|soigne|meilleur prix|livraison (gratuite|offerte) en \d/i);
    }
  });
});
