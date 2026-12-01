import { test, expect, devices, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { createOTP } from "@better-auth/utils/otp";
import { base32 } from "@better-auth/utils/base32";

/**
 * Scénarios A (2FA), E (après-vente), F (accès à la commande d'un autre client) et G (mobile),
 * dans un vrai navigateur, contre une build de production branchée sur la base de TEST.
 * Les commandes « livrées » sont des données de test créées directement en base (aucun paiement réel).
 */
const url = process.env.TEST_DATABASE_URL ?? "postgresql://qsd:qsd@localhost:5432/qsd_test";
const db = new PrismaClient({ datasources: { db: { url } } });
const ADMIN = { email: "e2e-admin@example.test", password: "E2E-only-password-2026!" };
const PASSWORD = "Client-E2E-password-2026";
const S = Date.now();
const SHOTS = process.env.E2E_SCREENSHOTS_DIR;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

const totp = (secret: string) => createOTP(base32.decode(secret), { digits: 6, period: 30 }).totp();

async function login(page: Page, email: string, password: string) {
  await page.goto("/connexion");
  await page.getByLabel(/e-mail/i).fill(email);
  await page.getByLabel(/mot de passe/i).fill(password);
  await page.getByRole("button", { name: /se connecter/i }).click();
}

async function makeCustomer(page: Page, email: string) {
  const res = await page.request.post("/api/auth/sign-up/email", { data: { name: `Client ${email.split("@")[0]}`, email, password: PASSWORD }, headers: { origin: "http://localhost:3100" } });
  expect(res.ok(), await res.text()).toBeTruthy();
  // La vérification d'e-mail est testée à part (Resend absent en test) : on marque l'adresse vérifiée.
  return db.user.update({ where: { email }, data: { emailVerified: true } });
}

async function deliveredOrder(userId: string, email: string) {
  const n = `E2E-${S}-${Math.floor(Math.random() * 1e6)}`;
  return db.order.create({
    data: {
      number: n, userId, email, status: "DELIVERED", paymentStatus: "SUCCEEDED", paidAt: new Date(), subtotalCents: 2990, shippingCents: 490, taxCents: 0, totalCents: 3480,
      shippingAddress: { firstName: "Test", lastName: "Client", line1: "1 rue de Test", postalCode: "75001", city: "Paris", country: "FR" },
      billingAddress: { firstName: "Test", lastName: "Client", line1: "1 rue de Test", postalCode: "75001", city: "Paris", country: "FR" },
      acceptedTermsAt: new Date(), guestAccessToken: `tok-${n}`,
      items: { create: [{ productName: "Gamelle anti-glouton (test)", sku: `SKU-${n}`, unitPriceCents: 2990, vatRateBps: 2000, quantity: 1, lineTotalCents: 2990 }] },
      shipments: { create: { trackingNumber: `TRK${S}`.slice(0, 20), carrierName: "Transporteur test", status: "DELIVERED", shippedAt: new Date(Date.now() - 5 * 86_400_000), deliveredAt: new Date(Date.now() - 86_400_000) } },
    },
  });
}

async function resetAdmin2fa() {
  await db.twoFactor.deleteMany({ where: { user: { email: ADMIN.email } } });
  await db.user.update({ where: { email: ADMIN.email }, data: { twoFactorEnabled: false } });
  await clearAuthRateLimit();
}
/** Les scénarios enchaînent plusieurs connexions admin : on vide le compteur Better Auth (5 connexions/min) entre deux tests. */
async function clearAuthRateLimit() {
  await db.rateLimit.deleteMany({ where: { NOT: { key: { startsWith: "app:" } } } });
}
test.beforeAll(resetAdmin2fa);
test.beforeEach(clearAuthRateLimit);
test.afterAll(async () => {
  await resetAdmin2fa(); // ne jamais laisser le compte admin E2E bloqué pour les autres scénarios
  await db.$disconnect();
});

test("A : activation de la 2FA, connexion en deux étapes, code faux refusé, désactivation", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.getByText(/pas protégé par la double authentification/)).toBeVisible();

  await page.goto("/compte/profil#securite");
  const sec = page.locator("#securite");
  await sec.getByLabel("Mot de passe actuel").fill(ADMIN.password);
  await sec.getByRole("button", { name: /Activer la double authentification/ }).click();
  await expect(sec.getByRole("img", { name: /QR code/ })).toBeVisible();
  const secret = (await sec.getByTestId("totp-secret").textContent())!.trim();
  expect(secret).toMatch(/^[A-Z2-7]{16,}$/);
  await shot(page, "A1-2fa-qr-code");
  await sec.getByLabel("Code à 6 chiffres").fill("000000");
  await sec.getByRole("button", { name: /Confirmer l'activation/ }).click();
  await expect(sec.getByText(/Code incorrect/)).toBeVisible();
  await sec.getByLabel("Code à 6 chiffres").fill(await totp(secret));
  await sec.getByRole("button", { name: /Confirmer l'activation/ }).click();
  await expect(sec.getByTestId("backup-codes").locator("li")).toHaveCount(10);
  const backup = (await sec.getByTestId("backup-codes").locator("li").first().textContent())!.trim();
  await shot(page, "A2-2fa-codes-secours");
  await sec.getByRole("button", { name: /J'ai conservé mes codes/ }).click();
  await expect(sec.getByText("Double authentification active")).toBeVisible();

  // Déconnexion puis reconnexion : le mot de passe seul ne suffit plus.
  await page.context().clearCookies();
  await login(page, ADMIN.email, ADMIN.password);
  await expect(page.getByTestId("two-factor-challenge")).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/connexion/); // aucune session tant que le code n'est pas saisi
  await login(page, ADMIN.email, ADMIN.password);
  await page.getByLabel("Code à 6 chiffres").fill("123456");
  await page.getByRole("button", { name: "Vérifier" }).click();
  await expect(page.getByText(/Code incorrect ou expiré/)).toBeVisible();
  await shot(page, "A3-2fa-code-refuse");
  // Code de secours (le code TOTP vient d'être consommé à l'activation : même fenêtre de 30 s refusée).
  await page.getByRole("button", { name: "Utiliser un code de secours" }).click();
  await page.getByLabel("Code de secours").fill(backup);
  await page.getByRole("button", { name: "Vérifier" }).click();
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.getByText(/pas protégé par la double authentification/)).toHaveCount(0);

  // Remise à l'état initial pour les autres scénarios.
  await page.goto("/compte/profil#securite");
  await page.locator("#securite").getByLabel("Mot de passe actuel").fill(ADMIN.password);
  await page.locator("#securite").getByRole("button", { name: /Désactiver la 2FA/ }).click();
  await expect(page).toHaveURL(/connexion/);
  await expect.poll(async () => (await db.user.findUniqueOrThrow({ where: { email: ADMIN.email } })).twoFactorEnabled).toBe(false);
  const admin = await db.user.findUniqueOrThrow({ where: { email: ADMIN.email } });
  expect(await db.auditLog.count({ where: { actorId: admin.id, action: { in: ["security.2fa_enabled", "security.2fa_disabled"] } } })).toBe(2);
});

test("F : un client ne voit ni la commande ni la demande d'un autre client (404)", async ({ page }) => {
  const a = await makeCustomer(page, `alice-${S}@example.test`);
  await makeCustomer(page, `bob-${S}@example.test`);
  const order = await deliveredOrder(a.id, a.email);
  const ret = await db.returnRequest.create({ data: { number: `R-E2E-${S}`, orderId: order.id, userId: a.id, type: "DAMAGED", reason: "Produit endommagé", items: [], events: { create: { toStatus: "REQUESTED", message: "secret d'Alice" } } } });

  await login(page, `bob-${S}@example.test`, PASSWORD);
  await expect(page).toHaveURL(/\/compte/);
  const r1 = await page.goto(`/compte/commandes/${order.number}`);
  expect(r1?.status()).toBe(404);
  const r2 = await page.goto(`/compte/retours/${ret.number}`);
  expect(r2?.status()).toBe(404);
  await expect(page.getByText("secret d'Alice")).toHaveCount(0);
  const r3 = await page.goto(`/compte/factures/${order.id}`);
  expect([404, 307, 308]).toContain(r3?.status() ?? 404);
  const r4 = await page.goto(`/suivi-commande?commande=${order.number}&cle=mauvaise-cle`);
  expect(r4?.status()).toBe(200);
  await expect(page.getByText("Gamelle anti-glouton (test)")).toHaveCount(0);
  const api = await page.request.get(`/api/admin/clients/${a.id}/export`);
  expect(api.status()).toBe(403);
  const adm = await page.goto("/admin");
  expect(page.url()).not.toContain("/admin");
  expect(adm?.status()).toBeLessThan(500);
});

test("E + G : demande « produit endommagé » sur mobile, suivi de l'historique, réponse de l'équipe", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await ctx.newPage();
  const c = await makeCustomer(page, `carla-${S}@example.test`);
  const order = await deliveredOrder(c.id, c.email);

  await login(page, c.email, PASSWORD);
  await expect(page).toHaveURL(/\/compte/);
  await page.goto(`/compte/commandes/${order.number}`);
  // Nouveau visiteur mobile : le bandeau cookies couvre le bas de l'écran ; on le refuse comme un vrai client.
  await page.getByRole("button", { name: "Tout refuser" }).click();
  await expect(page.getByRole("dialog", { name: /cookies/ })).toHaveCount(0);
  await page.getByText(/Un problème \? Retour, réclamation ou annulation/).click();
  await page.getByLabel("Type de demande").selectOption("DAMAGED");
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByText(/Sélectionnez au moins un article|Décrivez le problème/)).toBeVisible();
  await page.locator('input[name="item"]').first().check();
  await page.getByLabel("Description du problème").fill("Le couvercle est arrivé fendu, photos disponibles.");
  await shot(page, "E1-mobile-demande-sav");
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByText(/enregistrée/)).toBeVisible();

  const rr = await db.returnRequest.findFirstOrThrow({ where: { orderId: order.id } });
  expect(rr.type).toBe("DAMAGED");
  await page.goto("/compte/retours");
  await page.getByText(rr.number).click();
  await expect(page.getByTestId("return-history")).toContainText("Le couvercle est arrivé fendu");
  await page.getByLabel("Ajouter un message").fill("Je peux envoyer les photos par e-mail.");
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(page.getByText("Message envoyé à notre équipe.")).toBeVisible();

  // Traitement par l'équipe (via l'interface d'administration, sur ordinateur).
  const adminPage = await browser.newPage();
  await login(adminPage, ADMIN.email, ADMIN.password);
  await expect(adminPage).toHaveURL(/\/admin/);
  await adminPage.goto(`/admin/retours/${rr.id}`);
  await expect(adminPage.getByText("Je peux envoyer les photos par e-mail.")).toBeVisible();
  const statusForm = adminPage.locator("form").filter({ has: adminPage.locator('select[name="status"]') });
  await statusForm.locator('select[name="status"]').selectOption("APPROVED");
  await statusForm.locator('textarea[name="message"]').fill("Nous vous envoyons un produit de remplacement, inutile de renvoyer l'article abîmé.");
  await statusForm.locator('textarea[name="internalNote"]').fill("Remplacement à commander chez le fournisseur");
  await adminPage.getByRole("button", { name: "Enregistrer" }).click();
  await expect(adminPage.getByText("Demande mise à jour")).toBeVisible();
  await shot(adminPage, "E2-admin-traitement-sav");

  await page.reload();
  await expect(page.getByTestId("return-history")).toContainText("produit de remplacement");
  await expect(page.getByTestId("return-history")).not.toContainText("Remplacement à commander"); // note interne invisible
  await expect(page.getByText("Acceptée").first()).toBeVisible();
  const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sw).toBeLessThanOrEqual(1);
  await shot(page, "E3-mobile-historique-client");
  expect(await db.emailLog.count({ where: { to: c.email, type: { in: ["return_received", "return_update"] } } })).toBe(2);
  await ctx.close();
});

test("blog : page d'accueil, catégorie à URL propre, article avec produits cités", async ({ page }) => {
  const cat = await db.blogCategory.create({ data: { name: `Guides E2E ${S}`, slug: `guides-e2e-${S}`, description: "Catégorie de test." } });
  const sub = await db.category.findFirstOrThrow({ where: { isVisible: true, parentId: { not: null } } });
  const prod = await db.product.create({
    data: { name: `Produit blog ${S}`, slug: `produit-blog-${S}`, sku: `BLOG-${S}`, status: "PUBLISHED", publishedAt: new Date(Date.now() - 60_000), availability: "IN_STOCK", trackInventory: false, priceCents: 1990, vatRateBps: 2000, primaryCategoryId: sub.id, images: { create: [{ url: "/logo.png", alt: "Produit", position: 0 }] } },
  });
  await db.blogPost.create({ data: { title: `Bien choisir son produit ${S}`, slug: `bien-choisir-${S}`, excerpt: "Un guide de test.", content: `## Pourquoi\nVoir [le produit](/produit/${prod.slug}) et le rayon [ici](/categorie/${sub.slug}).`, status: "PUBLISHED", publishAt: new Date(Date.now() - 60_000), categoryId: cat.id, tags: ["test"] } });

  await page.goto("/blog");
  await expect(page.getByRole("heading", { name: `Bien choisir son produit ${S}` })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(`Guides E2E ${S}`) }).first().click();
  await expect(page).toHaveURL(new RegExp(`/blog/categorie/guides-e2e-${S}$`));
  await page.goto(`/blog?categorie=guides-e2e-${S}`);
  await expect(page).toHaveURL(new RegExp(`/blog/categorie/guides-e2e-${S}$`));
  await page.goto(`/blog/bien-choisir-${S}`);
  await expect(page.getByRole("heading", { name: "Les produits cités dans cet article" })).toBeVisible();
  await expect(page.getByText(`Produit blog ${S}`).first()).toBeVisible();
  await expect(page.getByText("19,90").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Voir les produits" })).toHaveAttribute("href", `/categorie/${sub.slug}`);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.join(" ")).toContain('"BlogPosting"');
  await shot(page, "blog-article");
  await db.blogPost.deleteMany({ where: { slug: `bien-choisir-${S}` } });
  await db.blogCategory.delete({ where: { id: cat.id } });
  await db.product.delete({ where: { id: prod.id } });
});
