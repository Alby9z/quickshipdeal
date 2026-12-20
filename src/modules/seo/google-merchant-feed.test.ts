import { describe, expect, it } from "vitest";
import { plainText, renderMerchantFeed, toMerchantItem } from "./google-merchant-feed";

/** Flux Google Merchant : prix identique à la boutique, aucune donnée interne, XML valide. */
function row(over: Record<string, unknown> = {}) {
  const now = new Date("2026-12-01T10:00:00Z");
  return {
    id: "p1", sku: "CJ-CJJT1034546", slug: "lampe-led", name: "Lampe LED <bureau> & salon", shortDescription: "Lampe de bureau", description: "Une **lampe** pratique.\n\n### Caractéristiques\n- 3 modes", brand: null,
    status: "PUBLISHED", primaryCategoryId: "c1", primaryCategory: { name: "Luminaires", slug: "luminaires", parent: { name: "Maison" } },
    costPriceCents: 700, priceCents: 2490, compareAtCents: null, salePriceCents: null, saleStartsAt: null, saleEndsAt: null, saleReferenceCents: null,
    vatRateBps: 2000, currency: "EUR", availability: "IN_STOCK", trackInventory: true, isFeatured: false, tags: [], weightGrams: 350,
    supplierId: "s1", supplierReference: "CJ-REF-123", salesCount: 0, viewCount: 0, ratingAverage: null, ratingCount: 0,
    publishedAt: now, createdAt: now, updatedAt: now, images: [{ url: "https://cdn.example/a.jpg", alt: "" }, { url: "https://cdn.example/b.jpg", alt: "" }], promotions: [], _count: { variants: 0 },
    ...over,
  };
}
const rate = { priceCents: 490, freeAboveCents: 4900 };
const get = (it: ReturnType<typeof toMerchantItem>, k: string) => it!.fields.filter(([f]) => f === k).map(([, v]) => v);

describe("flux Google Merchant", () => {
  it("produit normal : prix TTC, livraison 4,90 €, sans marque → identifier_exists no, sans référence fournisseur", () => {
    const it = toMerchantItem(row() as never, rate, "https://www.quickshipdeals.com");
    expect(get(it, "g:price")).toEqual(["24.90 EUR"]);
    expect(get(it, "g:sale_price")).toEqual([]);
    expect(get(it, "g:link")).toEqual(["https://www.quickshipdeals.com/produit/lampe-led"]);
    expect(get(it, "g:additional_image_link")).toEqual(["https://cdn.example/b.jpg"]);
    expect(get(it, "g:identifier_exists")).toEqual(["no"]);
    expect(get(it, "g:product_type")).toEqual(["Maison > Luminaires"]);
    expect(get(it, "g:shipping")[0]).toContain("<g:price>4.90 EUR</g:price>");
    expect(get(it, "g:description")[0]).toBe("Une lampe pratique.\n\nCaractéristiques\n• 3 modes");
    const json = JSON.stringify(it);
    for (const secret of ["CJ-", "700", "CJ-REF-123"]) expect(json).not.toContain(secret);
  });

  it("livraison offerte dès 49 €", () => {
    const it = toMerchantItem(row({ priceCents: 5900 }) as never, rate, "https://x");
    expect(get(it, "g:shipping")[0]).toContain("<g:price>0.00 EUR</g:price>");
  });

  it("promotion réelle : prix barré légal en g:price, prix payé en g:sale_price", () => {
    const it = toMerchantItem(row({ salePriceCents: 1990, saleReferenceCents: 2490, saleStartsAt: new Date(Date.now() - 86_400_000), saleEndsAt: new Date(Date.now() + 86_400_000) }) as never, rate, "https://x");
    expect(get(it, "g:price")).toEqual(["24.90 EUR"]);
    expect(get(it, "g:sale_price")).toEqual(["19.90 EUR"]);
    expect(get(it, "g:sale_price_effective_date")).toHaveLength(1);
  });

  it("exclut les produits sans image ; rupture → out_of_stock", () => {
    expect(toMerchantItem(row({ images: [] }) as never, rate, "https://x")).toBeNull();
    expect(get(toMerchantItem(row({ availability: "OUT_OF_STOCK" }) as never, rate, "https://x"), "g:availability")).toEqual(["out_of_stock"]);
  });

  it("XML échappé correctement", () => {
    const xml = renderMerchantFeed([toMerchantItem(row() as never, rate, "https://x")!], "https://x");
    expect(xml).toContain("<g:title>Lampe LED &lt;bureau&gt; &amp; salon</g:title>");
    expect(xml).toContain('xmlns:g="http://base.google.com/ns/1.0"');
    expect(plainText("[lien](https://a) ![img](b)")).toBe("lien");
  });
});
