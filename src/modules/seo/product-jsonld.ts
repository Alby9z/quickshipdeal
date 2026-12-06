type ShippingRateLd = { priceCents: number; freeAboveCents: number | null } | null;

/**
 * Données structurées d'un produit (Google Merchant / résultats enrichis).
 * N'affirme que ce que la boutique sait réellement : pas de frais de livraison si aucun tarif n'est actif,
 * pas de délai si le produit n'en a pas, pas de frais de retour (non définis par l'exploitant).
 */
export function productJsonLd(p: {
  url: string; name: string; description?: string | null; sku?: string | null; brand?: string | null; images: string[];
  currency: string; priceCents: number; availability: string; saleEndsAt?: Date | null; onSale?: boolean;
  ratingAverage?: number | null; ratingCount?: number;
  shippingRate: ShippingRateLd; leadTimeMinDays?: number | null; leadTimeMaxDays?: number | null; returnWindowDays?: number | null;
}) {
  const purchasable = p.availability !== "OUT_OF_STOCK" && p.availability !== "DISCONTINUED";
  const shippingCents = p.shippingRate ? (p.shippingRate.freeAboveCents != null && p.priceCents >= p.shippingRate.freeAboveCents ? 0 : p.shippingRate.priceCents) : null;
  const transit = p.leadTimeMinDays != null ? { "@type": "QuantitativeValue", minValue: p.leadTimeMinDays, maxValue: p.leadTimeMaxDays ?? p.leadTimeMinDays, unitCode: "DAY" } : null;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    ...(p.sku ? { sku: p.sku } : {}),
    ...(p.description ? { description: p.description } : {}),
    image: p.images,
    ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
    offers: {
      "@type": "Offer",
      url: p.url,
      priceCurrency: p.currency,
      price: (p.priceCents / 100).toFixed(2),
      availability: purchasable ? (p.availability === "ON_ORDER" ? "https://schema.org/BackOrder" : "https://schema.org/InStock") : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      ...(p.saleEndsAt && p.onSale ? { priceValidUntil: p.saleEndsAt.toISOString().slice(0, 10) } : {}),
      ...(shippingCents != null
        ? {
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingRate: { "@type": "MonetaryAmount", value: (shippingCents / 100).toFixed(2), currency: p.currency },
              shippingDestination: { "@type": "DefinedRegion", addressCountry: "FR" },
              ...(transit ? { deliveryTime: { "@type": "ShippingDeliveryTime", transitTime: transit } } : {}),
            },
          }
        : {}),
      ...(p.returnWindowDays && p.returnWindowDays > 0
        ? {
            hasMerchantReturnPolicy: {
              "@type": "MerchantReturnPolicy",
              applicableCountry: "FR",
              returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
              merchantReturnDays: p.returnWindowDays,
              returnMethod: "https://schema.org/ReturnByMail",
            },
          }
        : {}),
    },
    ...(p.ratingCount && p.ratingCount > 0 && p.ratingAverage ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.ratingAverage.toFixed(1), reviewCount: p.ratingCount } } : {}),
  };
}
