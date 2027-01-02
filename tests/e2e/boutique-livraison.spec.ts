import { test, expect, devices, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Parcours client complet sur la base de TEST : catégories non vides, cartes produit, variantes,
 * panier, livraison France 4,90 € offerte dès 49 €, page de commande ; sans clé Stripe, le paiement est refusé
 * avant toute création de commande.
 * Les produits ci-dessous sont des données de test locales (jamais publiées en production).
 */
const url = process.env.TEST_DATABASE_URL ?? "postgresql://qsd:qsd@localhost:5432/qsd_test";
const db = new PrismaClient({ datasources: { db: { url } } });
const S = Date.now();

test.beforeAll(async () => {
  const sub = await db.category.findUniqueOrThrow({ where: { slug: "sport-loisirs-et-detente" } });
  await db.shippingRate.create({ data: { name: "Livraison standard suivie (France)", countries: ["FR"], priceCents: 490, freeAboveCents: 4900, minDays: 5, maxDays: 18 } });
  const base = { status: "PUBLISHED" as const, publishedAt: new Date(Date.now() - 60_000), availability: "IN_STOCK" as const, trackInventory: false, primaryCategoryId: sub.id, vatRateBps: 2000 };
  await db.product.create({
    data: {
      ...base, name: `Kalimba test ${S}`, slug: `kalimba-test-${S}`, sku: `T-KAL-${S}`, priceCents: 2690, costPriceCents: 1054,
      description: "Kalimba 17 notes.", images: { create: [{ url: "/logo.png", alt: "Kalimba", position: 0 }] }, categories: { create: { categoryId: sub.id } },
      variants: { create: [
        { sku: `T-KAL-B-${S}`, name: "Bleu papillon", options: { Couleur: "Bleu" }, position: 0 },
        { sku: `T-KAL-R-${S}`, name: "Rose", options: { Couleur: "Rose" }, position: 1 },
        { sku: `T-KAL-US-${S}`, name: "Prise US", options: { Prise: "US" }, availability: "DISCONTINUED", position: 2 },
      ] },
    },
  });
  await db.product.create({
    data: {
      ...base, name: `Lanterne test ${S}`, slug: `lanterne-test-${S}`, sku: `T-LAN-${S}`, priceCents: 2190, costPriceCents: 787,
      description: "Lanterne LED.", images: { create: [{ url: "/logo.png", alt: "Lanterne", position: 0 }] }, categories: { create: { categoryId: sub.id } },
    },
  });
});
test.afterAll(async () => {
  // Retire les données de test pour ne pas fausser les autres scénarios (boutique vide, etc.).
  const ids = (await db.product.findMany({ where: { sku: { in: [`T-KAL-${S}`, `T-LAN-${S}`] } }, select: { id: true } })).map((p) => p.id);
  await db.cartItem.deleteMany({ where: { productId: { in: ids } } });
  await db.product.deleteMany({ where: { id: { in: ids } } });
  await db.shippingRate.deleteMany({ where: { name: "Livraison standard suivie (France)", countries: { has: "FR" } } });
  await db.$disconnect();
});

async function noHorizontalScroll(page: Page) {
  const { sw, cw, wide } = await page.evaluate(() => {
    const cw = document.documentElement.clientWidth;
    const wide: string[] = [];
    document.querySelectorAll("body *").forEach((e) => {
      const b = e.getBoundingClientRect();
      if (b.right > cw + 1 && b.width > 0) wide.push(`${e.tagName}.${String(e.className).slice(0, 80)} (${Math.round(b.width)}px)`);
    });
    return { sw: document.documentElement.scrollWidth, cw, wide: wide.slice(0, 6) };
  });
  expect(sw, `${page.url()} déborde : ${wide.join(" | ")}`).toBeLessThanOrEqual(cw + 1);
}

test("catégories : seules les catégories avec produits sont proposées", async ({ page }) => {
  await page.goto("/categories");
  await expect(page.getByRole("link", { name: "Loisirs et détente" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Accessoires pour animaux" })).toHaveCount(0);
});

test("parcours client : variantes, panier, seuil de livraison offerte, commande", async ({ page }) => {
  await page.goto("/categorie/sport-loisirs-et-detente?vue=liste");
  const kal = page.locator("article", { hasText: `Kalimba test ${S}` });
  await expect(kal.getByRole("link", { name: "Choisir une option" })).toBeVisible();
  await expect(kal.getByRole("link", { name: "Voir le produit" })).toBeVisible();
  const lan = page.locator("article", { hasText: `Lanterne test ${S}` });
  await expect(lan.getByRole("button", { name: /Ajouter au panier/ })).toBeVisible();

  await page.goto(`/produit/kalimba-test-${S}`);
  await expect(page.getByText(/livraison en France 4,90\s€, offerte dès 49,00\s€/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Prise US" })).toHaveCount(0); // variante non vendable masquée
  await page.getByRole("button", { name: "Rose" }).click();
  await page.getByRole("button", { name: /Ajouter au panier/ }).first().click();
  await expect(page.getByRole("button", { name: /Ajouté/ }).first()).toBeVisible();

  await page.goto("/panier");
  await expect(page.getByText("Rose").first()).toBeVisible();
  await expect(page.getByText(/Plus que\s+22,10\s€/)).toBeVisible(); // 49,00 − 26,90
  await expect(page.locator("dd", { hasText: "4,90" }).first()).toBeVisible();

  await page.goto("/categorie/sport-loisirs-et-detente?vue=liste");
  await page.locator("article", { hasText: `Lanterne test ${S}` }).getByRole("button", { name: /Ajouter au panier/ }).click();
  await expect(page.getByRole("button", { name: /Ajouté/ }).first()).toBeVisible();
  await page.goto("/panier");
  await expect(page.getByText(/Plus que\s+0,20\s€/)).toBeVisible(); // 48,80 € : il manque 0,20 €
  await page.locator("article, li, div", { hasText: `Lanterne test ${S}` }).getByRole("button", { name: /Augmenter|\+/ }).first().click();
  await expect(page.getByText("Livraison offerte pour cette commande.")).toBeVisible({ timeout: 15_000 }); // 70,80 €
  await expect(page.getByText("Offerte").first()).toBeVisible();

  await page.goto("/commande");
  await expect(page.getByText("Livraison standard suivie (France)")).toBeVisible();
  await expect(page.getByText("Offerte").first()).toBeVisible();
  await page.getByLabel("Adresse e-mail").fill(`client-${S}@example.test`);
  await page.locator("#shipping-fn").fill("Camille");
  await page.locator("#shipping-ln").fill("Test");
  await page.locator("#shipping-l1").fill("1 rue de Test");
  await page.locator("#shipping-pc").fill("75001");
  await page.locator("#shipping-ci").fill("Paris");
  await page.getByLabel(/conditions générales de vente/).check();
  await page.getByRole("button", { name: /payer|commander|paiement/i }).last().click();
  await expect(page.getByText(/paiement en ligne n.est pas encore activé/i).first()).toBeVisible({ timeout: 20_000 });

  const order = await db.order.findFirst({ where: { email: `client-${S}@example.test` }, include: { items: true } });
  if (order) {
    expect(order.paymentStatus).not.toBe("SUCCEEDED");
    expect(order.shippingCents).toBe(0);
    expect(order.subtotalCents).toBe(2690 + 2190 * 2);
  }
});

test("affichage mobile sans débordement horizontal", async ({ browser }) => {
  // iPhone 13 (390 px) et petit Android (360 px).
  for (const opts of [{ ...devices["iPhone 13"] }, { ...devices["iPhone 13"], viewport: { width: 360, height: 740 } }]) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    for (const path of ["/", "/boutique", "/categorie/sport-loisirs-et-detente", "/categorie/sport-loisirs-et-detente?vue=liste", `/produit/kalimba-test-${S}`, "/panier"]) {
      await page.goto(path);
      await noHorizontalScroll(page);
    }
    await ctx.close();
  }
});
