import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { aeSign, aeSignBase } from "./sign";
import { FREIGHT_FIXTURE, PRODUCT_FIXTURE } from "../../../tests/fixtures/aliexpress";
import { aeProductIdFrom, amountToCents, countryCode, EU_COUNTRIES, freightFeeCents, parseAeCategories, parseAeFreight, parseAeProduct, parseAeSearch, pickFreight, variantsShippedFrom } from "./parse";

const hmac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");

describe("signature AliExpress", () => {
  it("trie les paramètres, ignore sign et les vides, préfixe le chemin des appels système", () => {
    expect(aeSignBase({ b: "2", a: "1", sign: "x", empty: "" })).toBe("a1b2");
    expect(aeSignBase({ code: "c" }, "/auth/token/create")).toBe("/auth/token/createcodec");
  });
  it("HMAC-SHA256 en hexadécimal majuscule", () => {
    const p = { app_key: "123", method: "aliexpress.ds.product.get", timestamp: "1700000000000", sign_method: "sha256" };
    const expected = createHmac("sha256", "secret").update("app_key123methodaliexpress.ds.product.getsign_methodsha256timestamp1700000000000").digest("hex").toUpperCase();
    expect(aeSign("secret", p, "", hmac)).toBe(expected);
  });
});

describe("normalisation des réponses AliExpress", () => {
  it("montants en centimes, formats français et anglais", () => {
    expect(amountToCents("9.80")).toBe(980);
    expect(amountToCents("€4,99")).toBe(499);
    expect(amountToCents("1.234,56 €")).toBe(123456);
    expect(amountToCents("US $1,234.56")).toBe(123456);
    expect(amountToCents(12)).toBe(1200);
    expect(amountToCents("gratuit")).toBeNull();
  });
  it("pays d'expédition → code ISO", () => {
    expect(countryCode("Spain")).toBe("ES");
    expect(countryCode("China Mainland")).toBe("CN");
    expect(countryCode("FR")).toBe("FR");
    expect(EU_COUNTRIES.has("PL")).toBe(true);
  });
  it("fiche produit : variantes, options françaises, entrepôt, stock, photos https seulement", () => {
    const p = parseAeProduct(PRODUCT_FIXTURE);
    expect(p.productId).toBe("1005001234567890");
    expect(p.images).toEqual(["https://ae01.alicdn.com/kf/a.jpg", "https://ae01.alicdn.com/kf/b.jpg"]);
    expect(p.weightGrams).toBe(450);
    expect(p.specs).toEqual([{ name: "Matière", value: "ABS" }]);
    expect(p.variants.map((v) => [v.skuId, v.name, v.priceCents, v.stock, v.shipsFrom])).toEqual([
      ["12000001", "Blanc", 980, 120, "ES"],
      ["12000002", "Noir", 1040, 0, "ES"],
      ["12000003", "Blanc", 610, 999, "CN"],
    ]);
    expect(p.variants[0]!.skuAttr).toBe("14:193#Blanc;200007763:201336106");
    expect(p.variants[0]!.options).toEqual({ Couleur: "Blanc" });
  });
  it("produit introuvable : erreur explicite", () => {
    expect(() => parseAeProduct({ aliexpress_ds_product_get_response: { rsp_msg: "product not exist" } })).toThrow("product not exist");
  });
  it("filtre les variantes hors UE (sans indication = Chine)", () => {
    const eu = variantsShippedFrom(parseAeProduct(PRODUCT_FIXTURE).variants, EU_COUNTRIES);
    expect(eu.map((v) => v.skuId)).toEqual(["12000001", "12000002"]);
    expect(variantsShippedFrom([{ shipsFrom: null }], EU_COUNTRIES)).toEqual([]);
  });
  it("transport : options triées par prix, frais lus dans le format affiché, gratuit = 0", () => {
    const o = parseAeFreight(FREIGHT_FIXTURE);
    expect(o.map((x) => [x.code, x.feeCents, x.from])).toEqual([["FREE_SLOW", 0, "CN"], ["ES_LOCAL", 250, "ES"], ["CAINIAO_STANDARD", 499, "CN"]]);
    expect(freightFeeCents({ shipping_fee_cent: "3.11" })).toBe(311);
    // Délai maximal 12 jours : la livraison gratuite en 35 jours est écartée.
    expect(pickFreight(o, 12)?.code).toBe("ES_LOCAL");
    expect(pickFreight(o, 4)).toBeNull();
  });
  it("transport impossible : erreur", () => {
    expect(() => parseAeFreight({ aliexpress_ds_freight_query_response: { result: { success: false, msg: "can not ship" } } })).toThrow("can not ship");
  });
  it("catégories : chemin et niveau reconstruits", () => {
    const cats = parseAeCategories({ aliexpress_ds_category_get_response: { resp_result: { result: { categories: { category: [
      { category_id: 1, category_name: "Maison" }, { category_id: 2, category_name: "Cuisine", parent_category_id: 1 }, { category_id: 3, category_name: "Ustensiles", parent_category_id: 2 },
    ] } } } } });
    expect(cats.map((c) => [c.externalId, c.level, c.parentExternalId, c.path])).toEqual([["1", 1, null, "Maison"], ["2", 2, "1", "Maison › Cuisine"], ["3", 3, "2", "Maison › Cuisine › Ustensiles"]]);
  });
  it("recherche", () => {
    const r = parseAeSearch({ aliexpress_ds_text_search_response: { data: { totalCount: 1, products: { selection_search_product: [{ itemId: "1005", title: "Gourde", itemMainPic: "https://ae01.alicdn.com/x.jpg", targetSalePrice: "7.20", targetSalePriceCurrency: "EUR", orders: "53" }] } } } });
    expect(r).toEqual({ total: 1, items: [{ productId: "1005", title: "Gourde", image: "https://ae01.alicdn.com/x.jpg", priceCents: 720, currency: "EUR", orders: 53, rating: null }] });
  });
  it("identifiant depuis un lien ou un numéro", () => {
    expect(aeProductIdFrom("https://fr.aliexpress.com/item/1005004638293060.html?spm=a2g0o")).toBe("1005004638293060");
    expect(aeProductIdFrom("1005004638293060")).toBe("1005004638293060");
    expect(aeProductIdFrom("https://evil.example/item/1005004638293060.html")).toBeNull();
  });
});
