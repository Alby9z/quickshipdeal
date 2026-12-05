import { describe, expect, it } from "vitest";
import { productJsonLd } from "./product-jsonld";

const base = {
  url: "https://www.quickshipdeals.com/produit/laisse", name: "Laisse rétractable", description: "Laisse 5 m", sku: "QSD-123", brand: null,
  images: ["https://cf.cjdropshipping.com/a.jpg"], currency: "EUR", priceCents: 2990, availability: "IN_STOCK",
  shippingRate: { priceCents: 490, freeAboveCents: 4900 }, leadTimeMinDays: 6, leadTimeMaxDays: 12, returnWindowDays: 14,
};
type Offer = Record<string, unknown> & { shippingDetails?: { shippingRate: { value: string }; deliveryTime?: unknown }; hasMerchantReturnPolicy?: { merchantReturnDays: number } };

describe("JSON-LD produit", () => {
  it("frais de livraison, délai et politique de retour", () => {
    const ld = productJsonLd(base);
    const offer = ld.offers as Offer;
    expect(ld.sku).toBe("QSD-123");
    expect(offer.price).toBe("29.90");
    expect(offer.shippingDetails?.shippingRate.value).toBe("4.90");
    expect(offer.shippingDetails?.deliveryTime).toEqual({ "@type": "ShippingDeliveryTime", transitTime: { "@type": "QuantitativeValue", minValue: 6, maxValue: 12, unitCode: "DAY" } });
    expect(offer.hasMerchantReturnPolicy?.merchantReturnDays).toBe(14);
    expect(ld).not.toHaveProperty("brand"); // aucune marque inventée
  });
  it("livraison offerte au-delà du seuil", () => {
    expect((productJsonLd({ ...base, priceCents: 5900 }).offers as Offer).shippingDetails?.shippingRate.value).toBe("0.00");
  });
  it("aucun tarif actif : aucun frais de livraison affirmé", () => {
    expect(productJsonLd({ ...base, shippingRate: null }).offers).not.toHaveProperty("shippingDetails");
  });
  it("marque et note uniquement si elles existent", () => {
    const ld = productJsonLd({ ...base, brand: "Acme", ratingAverage: 4.5, ratingCount: 3 });
    expect(ld.brand).toEqual({ "@type": "Brand", name: "Acme" });
    expect(ld.aggregateRating).toEqual({ "@type": "AggregateRating", ratingValue: "4.5", reviewCount: 3 });
  });
});
