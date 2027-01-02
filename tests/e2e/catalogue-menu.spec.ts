import { test, expect, devices, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Menu Boutique visuel et pages catégories, sur la base de TEST (données locales, jamais publiées en production) :
 * vignettes de taille identique, sous-catégories vides masquées, navigation au toucher, aucun débordement
 * sur mobile (360 et 390 px), tablette (768 px) et ordinateur (1280 px).
 */
const url = process.env.TEST_DATABASE_URL ?? "postgresql://qsd:qsd@localhost:5432/qsd_test";
const db = new PrismaClient({ datasources: { db: { url } } });
const S = Date.now();
const created: string[] = [];

test.beforeAll(async () => {
  const sub = await db.category.findUniqueOrThrow({ where: { slug: "maison-eclairage" } });
  await db.category.update({ where: { id: sub.id }, data: { imageUrl: "/logo.png", description: "Veilleuses et lampes d'ambiance." } });
  for (const i of [1, 2]) {
    const p = await db.product.create({
      data: {
        name: `Veilleuse test ${S}-${i}`, slug: `veilleuse-test-${S}-${i}`, sku: `T-VEI-${S}-${i}`, priceCents: 1990 + i * 100, costPriceCents: 500,
        status: "PUBLISHED", publishedAt: new Date(Date.now() - 60_000), availability: "IN_STOCK", trackInventory: false, primaryCategoryId: sub.id,
        description: "Veilleuse LED.", images: { create: [{ url: "/logo.png", alt: "Veilleuse", position: 0 }] }, categories: { create: { categoryId: sub.id } },
      },
    });
    created.push(p.id);
  }
});
test.afterAll(async () => {
  await db.cartItem.deleteMany({ where: { productId: { in: created } } });
  await db.product.deleteMany({ where: { id: { in: created } } });
  await db.category.update({ where: { slug: "maison-eclairage" }, data: { imageUrl: null, description: null } });
  await db.$disconnect();
});

async function noHorizontalScroll(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw, `${page.url()} déborde horizontalement`).toBeLessThanOrEqual(cw + 1);
}

test("ordinateur : menu Boutique avec vignettes, seules les sous-catégories garnies apparaissent", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Navigation principale" }).getByRole("button", { name: /Boutique/ }).click();
  const panel = page.locator("[id]").filter({ has: page.getByRole("list", { name: "Univers" }) }).first();
  await panel.getByRole("button", { name: /Maison, décoration et rangement/ }).hover();
  const card = panel.getByRole("link", { name: /Éclairage/ });
  await expect(card).toBeVisible();
  // Vignette 4:3 recadrée sans déformation.
  const img = card.locator("img");
  await expect(img).toHaveCSS("object-fit", "cover");
  const box = await card.locator("span").first().boundingBox();
  expect(box && Math.abs(box.width / box.height - 4 / 3)).toBeLessThan(0.05);
  await expect(panel.getByRole("link", { name: /Linge de maison/ })).toHaveCount(0); // sous-catégorie vide masquée
  await card.click();
  await expect(page).toHaveURL(/\/categorie\/maison-eclairage/);
  await expect(page.getByRole("heading", { level: 1, name: "Éclairage" })).toBeVisible();
  await expect(page.getByText("Veilleuses et lampes d'ambiance.")).toBeVisible();
  await page.goto("/categorie/maison-eclairage?vue=liste");
  await expect(page.getByText(`Veilleuse test ${S}-1`)).toBeVisible();
});

test("page catégorie : tri et filtre prix appliqués depuis l'URL", async ({ page }) => {
  await page.goto("/categorie/maison-eclairage?tri=price_desc");
  const names = await page.locator("article").allInnerTexts();
  const i2 = names.findIndex((t) => t.includes(`${S}-2`));
  const i1 = names.findIndex((t) => t.includes(`${S}-1`));
  expect(i2).toBeGreaterThanOrEqual(0);
  expect(i2).toBeLessThan(i1);
  await page.goto("/categorie/maison-eclairage?max=21,00");
  await expect(page.getByText(`Veilleuse test ${S}-1`)).toBeVisible();
  await expect(page.getByText(`Veilleuse test ${S}-2`)).toHaveCount(0);
});

for (const [label, opts] of [
  ["mobile 360 px", { ...devices["iPhone 13"], viewport: { width: 360, height: 740 } }],
  ["mobile 390 px", { ...devices["iPhone 13"] }],
  ["tablette 768 px", { ...devices["iPad Mini"], viewport: { width: 768, height: 1024 } }],
] as const) {
  test(`${label} : menu dépliable, cibles tactiles, aucun débordement`, async ({ browser }) => {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("button", { name: /^Boutique/ }).click();
    await page.locator("#" + (await page.getByRole("button", { name: "Menu" }).getAttribute("aria-controls"))).getByRole("button", { name: /Maison, décoration et rangement/ }).click();
    const link = page.locator("#" + (await page.getByRole("button", { name: "Menu" }).getAttribute("aria-controls"))).getByRole("link", { name: /Éclairage/ });
    await expect(link).toBeVisible();
    const box = await link.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44); // cible tactile confortable
    const panel = await page.locator("#" + (await page.getByRole("button", { name: "Menu" }).getAttribute("aria-controls"))).boundingBox();
    expect(panel!.x).toBeGreaterThanOrEqual(0);
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(opts.viewport.width + 1); // panneau entièrement visible
    await link.click();
    await expect(page).toHaveURL(/\/categorie\/maison-eclairage/);
    await noHorizontalScroll(page);
    await page.goto("/categorie/maison-eclairage?vue=liste");
    // Filtres repliés par défaut sur mobile et tablette, dépliables.
    await page.getByText("Filtres et tri").click();
    await expect(page.locator("details[open]").getByLabel("Trier par")).toBeVisible();
    for (const path of ["/", "/boutique", "/categories", "/categorie/maison-decoration-et-rangement"]) {
      await page.goto(path);
      await noHorizontalScroll(page);
    }
    await ctx.close();
  });
}
