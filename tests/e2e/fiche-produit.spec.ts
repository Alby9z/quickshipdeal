import { test, expect, devices, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import zlib from "node:zlib";

/**
 * Fiche produit sur la base de TEST, avec un produit au format CJ (référence CJ-…, variantes Couleur × Taille,
 * photo propre à chaque couleur dans les données fournisseur, prix et stock différents selon la variante).
 * Vérifie : références CJ invisibles côté client mais intactes en base, visionneuse photo, variantes réelles,
 * options indisponibles bloquées, panier avec les bonnes variantes / quantités / prix, ordinateur et mobile.
 * Aucune commande fournisseur, aucun paiement : seul le panier est utilisé.
 */
const url = process.env.TEST_DATABASE_URL ?? "postgresql://qsd:qsd@localhost:5432/qsd_test";
const db = new PrismaClient({ datasources: { db: { url } } });
const S = Date.now();
const SKU = `CJ-CJJT${S}`;
const SLUG = `parapluie-test-${S}`;

/** PNG uni 4×4 (aucun fichier ajouté au site). */
function png(r: number, g: number, b: number) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf: Buffer) => { let c = 0xffffffff; for (const x of buf) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(4, 0); ihdr.writeUInt32BE(4, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.concat(Array.from({ length: 4 }, () => Buffer.from([0, r, g, b, r, g, b, r, g, b, r, g, b])));
  const out = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
  return `data:image/png;base64,${out.toString("base64")}`;
}
const IMG = { main: png(120, 120, 120), beige: png(222, 200, 160), rose: png(240, 150, 190), violet: png(130, 60, 200), bleu: png(40, 90, 220) };
const VARIANTS = [
  { key: "beige-s", Color: "Beige", Size: "S", image: IMG.beige },
  { key: "beige-m", Color: "Beige", Size: "M", image: IMG.beige },
  { key: "rose-s", Color: "Pink", Size: "S", image: IMG.rose },
  { key: "violet-s", Color: "Purple", Size: "S", image: IMG.violet, priceCents: 2990 },
  { key: "violet-m", Color: "Purple", Size: "M", image: IMG.violet, availability: "OUT_OF_STOCK" as const },
  { key: "bleu-s", Color: "Blue", Size: "S", image: IMG.bleu, availability: "OUT_OF_STOCK" as const },
];
let productId = "";
let supplierId = "";

test.beforeAll(async () => {
  const sub = await db.category.findUniqueOrThrow({ where: { slug: "sport-loisirs-et-detente" } });
  const supplier = await db.supplier.create({ data: { name: `CJ test ${S}`, type: "CJDROPSHIPPING" } });
  supplierId = supplier.id;
  const p = await db.product.create({
    data: {
      name: `Parapluie test ${S}`, slug: SLUG, sku: SKU, status: "PUBLISHED", publishedAt: new Date(Date.now() - 60_000), availability: "IN_STOCK", trackInventory: false,
      primaryCategoryId: sub.id, priceCents: 2490, costPriceCents: 800, vatRateBps: 2000, supplierId, supplierReference: `PID-${S}`,
      description: "Parapluie compact.\n\nOuverture automatique.", shortDescription: "Parapluie pliant léger.",
      images: { create: [{ url: IMG.main, alt: "Parapluie", position: 0 }] },
      categories: { create: { categoryId: sub.id } },
    },
  });
  productId = p.id;
  for (const [i, v] of VARIANTS.entries()) {
    const pv = await db.productVariant.create({
      data: { productId: p.id, sku: `CJ-CJJT${S}-${v.key}`, name: `${v.Color}-${v.Size}`, options: { Color: v.Color, Size: v.Size }, priceCents: v.priceCents ?? null, availability: v.availability ?? "IN_STOCK", position: i },
    });
    await db.supplierProduct.create({
      data: { supplierId, productId: p.id, variantId: pv.id, externalSku: `CJJT${S}-${v.key}`, externalId: `VID-${S}-${v.key}`, externalProductId: `PID-${S}`, rawData: { vid: `VID-${S}-${v.key}`, image: v.image }, stockQuantity: v.availability ? 0 : 50 },
    });
  }
});
test.afterAll(async () => {
  await db.cartItem.deleteMany({ where: { productId } });
  await db.product.deleteMany({ where: { id: productId } });
  await db.supplierProduct.deleteMany({ where: { supplierId } });
  await db.supplier.deleteMany({ where: { id: supplierId } });
  await db.$disconnect();
});

const mainImage = (page: Page) => page.getByTestId("gallery-main").locator("img");
const price = (page: Page) => page.getByTestId("product-price");

async function noHorizontalScroll(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw).toBeLessThanOrEqual(cw + 1);
}

test("références CJ masquées côté client, intactes en base", async ({ page }) => {
  await page.goto(`/produit/${SLUG}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Parapluie test ${S}`);
  await expect(page.locator("body")).not.toContainText("CJJT");
  await expect(page.locator("body")).not.toContainText("Réf. CJ");
  expect(await page.content()).not.toContain(`CJJT${S}`); // ni dans le HTML, ni dans les données JSON-LD / React
  await page.goto("/categorie/sport-loisirs-et-detente");
  await expect(page.locator("article", { hasText: `Parapluie test ${S}` })).not.toContainText("CJJT");

  const p = await db.product.findUniqueOrThrow({ where: { id: productId }, include: { variants: true, supplierProducts: true } });
  expect(p.sku).toBe(SKU);
  expect(p.supplierReference).toBe(`PID-${S}`);
  expect(p.variants.every((v) => v.sku.startsWith(`CJ-CJJT${S}-`))).toBe(true);
  expect(p.supplierProducts).toHaveLength(VARIANTS.length);
  expect(p.supplierProducts.every((sp) => sp.externalId?.startsWith(`VID-${S}`) && sp.externalProductId === `PID-${S}`)).toBe(true);
});

test("couleurs et tailles : photo, prix, stock et disponibilité suivent la vraie variante", async ({ page }) => {
  await page.goto(`/produit/${SLUG}`);
  // Première variante disponible sélectionnée : Beige / S, photo beige.
  await expect(page.getByTestId("selected-Couleur")).toHaveText("Beige");
  await expect(page.getByTestId("selected-Taille")).toHaveText("S");
  await expect(mainImage(page)).toHaveAttribute("src", IMG.beige);
  await expect(price(page)).toContainText("24,90");

  for (const [label, img] of [["Rose", IMG.rose], ["Violet", IMG.violet], ["Beige", IMG.beige]] as const) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.getByTestId("selected-Couleur")).toHaveText(label);
    await expect(page.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(mainImage(page)).toHaveAttribute("src", img);
    await expect(page).toHaveURL(/variante=/);
  }

  // Violet : prix propre à la variante.
  await page.getByRole("button", { name: "Violet", exact: true }).click();
  await expect(price(page)).toContainText("29,90");
  await expect(page.getByRole("button", { name: "Ajouter au panier" })).toBeEnabled();
  // Violet / M : épuisé, indiqué et non ajoutable.
  await page.getByRole("button", { name: "M (indisponible)" }).click();
  await expect(page.getByTestId("product-stock")).toContainText("Rupture de stock");
  await expect(page.getByRole("button", { name: "Indisponible", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Violet", exact: true })).toHaveAttribute("aria-pressed", "true"); // Violet reste proposé (Violet / S disponible)
  await expect(page.getByText("Cette variante est indisponible")).toBeVisible();
  // Bleu : épuisé dans toutes les tailles.
  await expect(page.getByRole("button", { name: "Bleu (indisponible)" })).toBeVisible();
  // Rose / M n'existe pas : choisir Rose bascule sur Rose / S.
  await page.getByRole("button", { name: "Rose", exact: true }).click();
  await expect(page.getByTestId("selected-Taille")).toHaveText("S");
  await expect(page.getByRole("button", { name: "Ajouter au panier" })).toBeEnabled();
  await expect(price(page)).toContainText("24,90");

  // Clic sur une miniature de couleur : la couleur correspondante est sélectionnée.
  const thumbs = page.getByRole("list", { name: "Miniatures" }).getByRole("button");
  await expect(thumbs).toHaveCount(5); // photo principale + 4 couleurs
  await thumbs.nth(3).click(); // violet
  await expect(page.getByTestId("selected-Couleur")).toHaveText("Violet");
  await expect(thumbs.nth(3)).toHaveAttribute("aria-current", "true");

  // Lien partagé vers une variante.
  await page.reload();
  await expect(page.getByTestId("selected-Couleur")).toHaveText("Violet");
});

test("visionneuse : ouverture, navigation, zoom et fermeture", async ({ page }) => {
  await page.goto(`/produit/${SLUG}`);
  await page.getByTestId("gallery-main").click();
  const box = page.getByTestId("lightbox");
  await expect(box).toBeVisible();
  await expect(box).toContainText("2 / 5"); // photo beige
  await page.keyboard.press("ArrowRight");
  await expect(box).toContainText("3 / 5");
  await box.getByRole("button", { name: "Photo suivante" }).click();
  await expect(box).toContainText("4 / 5");
  await box.getByRole("button", { name: "Photo précédente" }).click();
  await expect(box).toContainText("3 / 5");
  await box.getByRole("button", { name: "Afficher la photo 1" }).click();
  await expect(box).toContainText("1 / 5");
  await box.getByRole("button", { name: "Zoomer" }).click();
  await expect(box.getByRole("button", { name: "Dézoomer" })).toBeVisible();
  await box.getByRole("button", { name: "Dézoomer" }).click();
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  // La galerie reste synchronisée sur la dernière photo vue.
  await expect(mainImage(page)).toHaveAttribute("src", IMG.main);

  await page.getByTestId("gallery-main").click();
  await page.getByRole("button", { name: "Fermer la visionneuse" }).click();
  await expect(box).toBeHidden();

  // Clic à l'extérieur de l'image : fermeture.
  await page.getByTestId("gallery-main").click();
  await expect(box).toBeVisible();
  const stage = await page.getByTestId("lightbox-stage").boundingBox();
  await page.mouse.click(stage!.x + 5, stage!.y + 5);
  await expect(box).toBeHidden();
});

test("panier : plusieurs variantes avec la bonne quantité et le bon prix", async ({ page }) => {
  await page.goto(`/produit/${SLUG}?variante=x`);
  await page.getByRole("button", { name: "Violet", exact: true }).click();
  await page.getByRole("button", { name: "Augmenter la quantité" }).click();
  await expect(page.getByTestId("qty")).toHaveText("2");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByRole("button", { name: /Ajouté/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter au panier" })).toBeVisible({ timeout: 6_000 });

  await page.getByRole("button", { name: "Beige", exact: true }).click();
  await page.getByRole("button", { name: "M", exact: true }).click();
  await expect(page.getByTestId("selected-Taille")).toHaveText("M");
  await page.getByRole("button", { name: "Diminuer la quantité" }).click(); // la quantité choisie est conservée d'une variante à l'autre
  await expect(page.getByTestId("qty")).toHaveText("1");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByRole("button", { name: /Ajouté/ })).toBeVisible();

  await page.goto("/panier");
  const violet = page.locator("li", { hasText: "Purple-S" });
  await expect(violet).toContainText("59,80"); // 2 × 29,90
  await expect(violet).toContainText("29,90");
  const beige = page.locator("li", { hasText: "Beige-M" });
  await expect(beige).toContainText("24,90");
  await expect(page.locator("body")).not.toContainText("CJJT");
  // Photo de la variante au panier.
  await expect(violet.locator("img")).toHaveAttribute("src", IMG.violet);

  const items = await db.cartItem.findMany({ where: { productId }, include: { variant: true } });
  expect(items.map((i) => [i.variant?.sku, i.quantity]).sort()).toEqual([[`CJ-CJJT${S}-beige-m`, 1], [`CJ-CJJT${S}-violet-s`, 2]]);
});

for (const [name, opts] of [["mobile 390 px", { ...devices["iPhone 13"] }], ["mobile 360 px", { ...devices["iPhone 13"], viewport: { width: 360, height: 740 } }]] as const) {
  test(`fiche produit sur ${name} : options, visionneuse tactile, pas de débordement`, async ({ browser }) => {
    const ctx = await browser.newContext({ ...opts });
    const page = await ctx.newPage();
    await page.goto(`/produit/${SLUG}`);
    await noHorizontalScroll(page);
    await page.getByRole("button", { name: "Violet", exact: true }).tap();
    await expect(mainImage(page)).toHaveAttribute("src", IMG.violet);
    await expect(price(page)).toContainText("29,90");
    await page.getByTestId("gallery-main").tap();
    const box = page.getByTestId("lightbox");
    await expect(box).toBeVisible();
    await expect(box).toContainText("4 / 5");
    // Glissement vers la gauche : photo suivante.
    const stage = (await page.getByTestId("lightbox-stage").boundingBox())!;
    const y = stage.y + stage.height / 2;
    await page.mouse.move(stage.x + stage.width * 0.8, y);
    await page.mouse.down();
    await page.mouse.move(stage.x + stage.width * 0.2, y, { steps: 6 });
    await page.mouse.up();
    await expect(box).toContainText("5 / 5");
    await box.getByRole("button", { name: "Fermer la visionneuse" }).tap();
    await expect(box).toBeHidden();
    await noHorizontalScroll(page);
    await ctx.close();
  });
}
