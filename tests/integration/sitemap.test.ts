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

  it("inclut la newsletter publique mais pas les pages utilitaires sensibles", async () => {
    const urls = await paths();
    for (const path of ["/suivi-commande", "/commande", "/compte", "/newsletter/confirmation", "/newsletter/desinscription"]) expect(urls).not.toContain(path);
    expect(urls).toContain("/newsletter");
  });
  it("respecte les noindex des catégories, articles, produits et pages CMS", async () => {
    const hidden = await db.category.create({ data: { name: "Catégorie noindex", slug: "categorie-noindex", seo: { create: { noIndex: true } } } });
    const good = await db.category.create({ data: { name: "Catégorie visible", slug: "categorie-visible" } });
    const hiddenProduct = await makeProduct();
    const publicProduct = await makeProduct();
    await db.product.update({ where: { id: hiddenProduct.id }, data: { primaryCategory: { connect: { id: hidden.id } }, seo: { create: { noIndex: true } } } });
    await db.product.update({ where: { id: publicProduct.id }, data: { primaryCategoryId: good.id } });
    await db.blogPost.create({ data: { title: "Article noindex", slug: "article-noindex", content: "Contenu", status: "PUBLISHED", seo: { create: { noIndex: true } } } });
    await db.blogPost.create({ data: { title: "Article indexable", slug: "article-indexable", content: "Contenu", status: "PUBLISHED" } });
    await db.blogPost.create({ data: { title: "Article futur", slug: "article-futur", content: "Contenu", status: "SCHEDULED", publishAt: new Date(Date.now() + 86_400_000) } });
    await db.page.create({ data: { key: "about", title: "À propos", slug: "a-propos", content: "Contenu", status: "PUBLISHED", seo: { create: { noIndex: true } } } });
    await db.page.create({ data: { key: "faq", title: "FAQ", slug: "faq", content: "Contenu", status: "PUBLISHED" } });
    await db.page.create({ data: { key: "privacy", title: "Confidentialité", slug: "confidentialite", content: "Brouillon", status: "DRAFT" } });
    const urls = await paths();
    for (const path of ["/categorie/categorie-noindex", `/produit/${hiddenProduct.slug}`, "/blog/article-noindex", "/blog/article-futur", "/a-propos", "/confidentialite"]) expect(urls).not.toContain(path);
    for (const path of ["/categorie/categorie-visible", `/produit/${publicProduct.slug}`, "/blog/article-indexable", "/faq"]) expect(urls).toContain(path);
    expect(new Set(urls).size).toBe(urls.length);
  });
});