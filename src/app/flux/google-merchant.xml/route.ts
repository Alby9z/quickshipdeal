import { googleMerchantFeed } from "@/modules/seo/google-merchant-feed";

// Généré à la demande (pas au build) : le build ne dépend pas de la base.
export const dynamic = "force-dynamic";

/**
 * GET /flux/google-merchant.xml — flux produits public pour Google Merchant Center (fiches gratuites Google Shopping).
 * Uniquement des informations déjà visibles sur la boutique. Mis en cache 1 h sur le CDN (Google le lit une fois par jour).
 */
export async function GET() {
  const { xml, total, included } = await googleMerchantFeed();
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "noindex",
      "X-Feed-Products": `${included}/${total}`,
    },
  });
}
