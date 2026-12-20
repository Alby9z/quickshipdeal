import "server-only";
import { aeRequest } from "./client";
import { parseAeCategories, parseAeFreight, parseAeProduct, parseAeSearch } from "./parse";

/**
 * Appels catalogue de l'API AliExpress Dropshipping. Prix demandés en euros, livraison France,
 * textes en français (traduction AliExpress, toujours relus avant publication).
 */
export type AeLocale = { shipTo: string; currency: string; language: string };
const DEFAULT: AeLocale = { shipTo: "FR", currency: "EUR", language: "fr" };

export async function getAeProduct(productId: string, loc: AeLocale = DEFAULT) {
  return parseAeProduct(await aeRequest("aliexpress.ds.product.get", { product_id: productId, ship_to_country: loc.shipTo, target_currency: loc.currency, target_language: loc.language }));
}

/** Options de livraison d'une variante vers le pays de livraison (aliexpress.ds.freight.query). */
export async function getAeFreight(productId: string, skuId: string, quantity = 1, loc: AeLocale = DEFAULT) {
  return parseAeFreight(
    await aeRequest("aliexpress.ds.freight.query", {
      queryDeliveryReq: { quantity, shipToCountry: loc.shipTo, productId, selectedSkuId: skuId, language: "fr_FR", currency: loc.currency, locale: "fr_FR" },
    }),
  );
}

export async function fetchAeCategories() {
  return parseAeCategories(await aeRequest("aliexpress.ds.category.get", { language: "fr" }));
}

export async function searchAeProducts(p: { keyword?: string; categoryId?: string; page?: number; size?: number }, loc: AeLocale = DEFAULT) {
  return parseAeSearch(
    await aeRequest("aliexpress.ds.text.search", {
      keyWord: p.keyword,
      categoryId: p.categoryId,
      local: "fr_FR",
      countryCode: loc.shipTo,
      currency: loc.currency,
      pageIndex: p.page ?? 1,
      pageSize: p.size ?? 20,
    }),
  );
}
