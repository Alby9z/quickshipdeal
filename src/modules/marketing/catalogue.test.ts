import { beforeEach, describe, expect, it, vi } from "vitest";

/** Flux catalogue marketing : liste blanche des champs, prix identique à la boutique, jeton dédié. */
const TOKEN = "m".repeat(40);

function row(over: Record<string, unknown> = {}) {
  const now = new Date("2026-12-01T10:00:00Z");
  return {
    id: "p1", sku: "QSD-001", slug: "lampe-led", name: "Lampe LED", shortDescription: "Lampe de bureau", description: "Longue description", brand: "Lumi",
    status: "PUBLISHED", primaryCategoryId: "c1", primaryCategory: { name: "Maison", slug: "maison" },
    categories: [{ category: { slug: "maison", name: "Maison" } }, { category: { slug: "bureau", name: "Bureau" } }],
    costPriceCents: 700, priceCents: 2490, compareAtCents: null, salePriceCents: null, saleStartsAt: null, saleEndsAt: null, saleReferenceCents: null,
    vatRateBps: 2000, currency: "EUR", availability: "IN_STOCK", trackInventory: true, isFeatured: false, tags: ["led", "bureau"],
    supplierId: "s1", supplierReference: "CJ-REF-123", salesCount: 4, viewCount: 99, ratingAverage: 4.5, ratingCount: 2,
    publishedAt: now, createdAt: now, updatedAt: now, images: [{ url: "https://cdn.example/lampe.jpg", alt: "Lampe" }], promotions: [], _count: { variants: 0 },
    ...over,
  };
}

describe("flux catalogue marketing", () => {
  beforeEach(() => { vi.resetModules(); });

  it("n'expose que des informations publiques : ni prix d'achat, ni fournisseur, ni stock", async () => {
    process.env.MARKETING_FEED_TOKEN = TOKEN;
    const { toMarketingProduct } = await import("./catalogue");
    const out = toMarketingProduct(row() as never, "https://www.quickshipdeals.com");
    expect(out).toMatchObject({ id: "p1", sku: "QSD-001", url: "https://www.quickshipdeals.com/produit/lampe-led", priceCents: 2490, compareAtCents: null, currency: "EUR", categories: ["maison", "bureau"] });
    const json = JSON.stringify(out);
    for (const secret of ["costPrice", "700", "supplier", "CJ-REF-123", "viewCount", "Longue description"]) expect(json).not.toContain(secret);
    expect(Object.keys(out).sort()).toEqual(["availability", "brand", "categories", "category", "compareAtCents", "currency", "discountPercent", "id", "image", "isNew", "name", "offer", "priceCents", "publishedAt", "ratingAverage", "ratingCount", "salesCount", "shortDescription", "sku", "slug", "tags", "updatedAt", "url"].sort());
  });

  it("le prix promotionnel suit exactement le calcul de la boutique (prix barré légal uniquement)", async () => {
    const { toMarketingProduct } = await import("./catalogue");
    const { toCard } = await import("@/modules/catalog/repository");
    const r = row({ salePriceCents: 1990, saleReferenceCents: 2490, saleStartsAt: new Date(Date.now() - 86_400_000), saleEndsAt: new Date(Date.now() + 86_400_000) });
    const out = toMarketingProduct(r as never, "https://www.quickshipdeals.com");
    const card = toCard(r as never);
    expect(out.priceCents).toBe(card.price.unitCents);
    expect(out.compareAtCents).toBe(card.price.compareAtCents);
    expect(out.priceCents).toBe(1990);
  });

  it("jeton absent ou trop court : 503 ; mauvais jeton : 401 ; bon jeton : accès", async () => {
    process.env.MARKETING_FEED_TOKEN = "";
    let { guardMarketing } = await import("@/lib/marketing-auth");
    expect((await guardMarketing(new Request("https://x/api/marketing/v1/catalogue")))?.status).toBe(503);

    vi.resetModules();
    process.env.MARKETING_FEED_TOKEN = TOKEN;
    ({ guardMarketing } = await import("@/lib/marketing-auth"));
    const req = (auth?: string) => new Request("https://x/api/marketing/v1/catalogue", { headers: auth ? { authorization: auth, "x-forwarded-for": "203.0.113.9" } : { "x-forwarded-for": "203.0.113.9" } });
    expect((await guardMarketing(req()))?.status).toBe(401);
    expect((await guardMarketing(req(`Bearer ${"x".repeat(40)}`)))?.status).toBe(401);
    expect(await guardMarketing(req(`Bearer ${TOKEN}`))).toBeNull();
  });

  it("le jeton de l'API v1 (commandes) n'ouvre pas le flux marketing", async () => {
    process.env.MARKETING_FEED_TOKEN = TOKEN;
    process.env.API_V1_TOKEN = "v".repeat(40);
    const { guardMarketing } = await import("@/lib/marketing-auth");
    const r = await guardMarketing(new Request("https://x/api/marketing/v1/catalogue", { headers: { authorization: `Bearer ${"v".repeat(40)}`, "x-forwarded-for": "203.0.113.10" } }));
    expect(r?.status).toBe(401);
  });
});
