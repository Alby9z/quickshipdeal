import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import sitemap from "@/app/sitemap";
import { makeProduct, resetDb } from "./helpers";

beforeEach(resetDb);

const paths = async () => (await sitemap()).map((e) => new URL(e.url).pathname);

describe("sitemap", () => {
  it("contient les univers (catégories parentes) dont une sous-catégorie a des produits", async () => {
    const univers = await db.category.create({ data: { name: "High-tech", slug: "high-tech-test" } });
    const sous = await db.category.create({ data: { name: "Audio", slug: "audio-test", parentId: univers.id } });
    const vide = await db.category.create({ data: { name: "Vide", slug: "vide-test" } });
    await db.category.create({ data: { name: "Cachée", slug: "cachee-test", isVisible: false, children: { create: { name: "Sous cachée", slug: "sous-cachee-test" } } } });
    const p = await makeProduct();
    await db.product.update({ where: { id: p.id }, data: { primaryCategoryId: sous.id, publishedAt: new Date(Date.now() - 86_400_000) } });

    const urls = await paths();
    expect(urls).toContain("/categorie/audio-test");
    expect(urls).toContain("/categorie/high-tech-test");
    expect(urls).not.toContain(`/categorie/${vide.slug}`);
    expect(urls).not.toContain("/categorie/cachee-test");
  });

  it("n'inclut pas la page utilitaire de suivi de commande", async () => {
    expect(await paths()).not.toContain("/suivi-commande");
  });
});
