/**
 * Normalisation des réponses de l'API AliExpress Dropshipping (fonctions pures, testées sur des réponses types).
 * AliExpress emballe souvent les listes dans un objet ({ x: { x_d_t_o: [...] } }) : `list` les déballe.
 * Aucune donnée n'est inventée : un champ absent reste null.
 */

type J = Record<string, unknown>;

export function list(v: unknown): J[] {
  if (Array.isArray(v)) return v as J[];
  if (v && typeof v === "object") {
    const inner = Object.values(v as J).find(Array.isArray);
    if (inner) return inner as J[];
  }
  return [];
}

const obj = (v: unknown): J => (v && typeof v === "object" && !Array.isArray(v) ? (v as J) : {});
const s = (v: unknown) => (v == null || v === "" ? null : String(v).trim() || null);

/** Montant AliExpress (« 12.34 », « 12,34 », « € 12,34 », nombre) → centimes. null si illisible. */
export function amountToCents(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) : null;
  if (typeof v !== "string") return null;
  const m = v.replace(/\s/g, "").match(/(\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?)/);
  if (!m) return null;
  let num = m[1]!;
  // « 1.234,56 » ou « 1,234.56 » : le dernier séparateur est la décimale.
  const lastSep = Math.max(num.lastIndexOf(","), num.lastIndexOf("."));
  if (lastSep >= 0 && num.length - lastSep - 1 <= 2) num = num.slice(0, lastSep).replace(/[.,]/g, "") + "." + num.slice(lastSep + 1);
  else num = num.replace(/[.,]/g, "");
  const n = Number(num);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

// ─────────── Pays d'expédition ───────────

/** Propriété de variante « Ships From » (identifiant fixe chez AliExpress). */
export const SHIPS_FROM_PROPERTY_ID = "200007763";

const COUNTRY_CODES: Record<string, string> = {
  china: "CN", "china mainland": "CN", "mainland china": "CN", spain: "ES", france: "FR", poland: "PL", germany: "DE", "czech republic": "CZ", czechia: "CZ",
  italy: "IT", belgium: "BE", netherlands: "NL", portugal: "PT", austria: "AT", hungary: "HU", slovakia: "SK", slovenia: "SI", romania: "RO", bulgaria: "BG",
  greece: "GR", ireland: "IE", sweden: "SE", denmark: "DK", finland: "FI", latvia: "LV", lithuania: "LT", estonia: "EE", croatia: "HR", luxembourg: "LU",
  "united kingdom": "GB", uk: "GB", "united states": "US", usa: "US", turkey: "TR", "russian federation": "RU", russia: "RU", australia: "AU", brazil: "BR",
};

/** Pays de l'Union européenne (livraison vers la France sans douane). */
export const EU_COUNTRIES = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);

export function countryCode(v: unknown): string | null {
  const raw = s(v);
  if (!raw) return null;
  if (/^[A-Z]{2}$/.test(raw)) return raw === "UK" ? "GB" : raw;
  return COUNTRY_CODES[raw.toLowerCase()] ?? null;
}

// ─────────── Produit ───────────

export type AeVariant = {
  skuId: string;
  /** Attribut à transmettre à la commande (sku_attr). */
  skuAttr: string;
  name: string;
  options: Record<string, string>;
  priceCents: number | null;
  currency: string;
  stock: number | null;
  /** Pays d'expédition (code ISO), null si non précisé (souvent : Chine). */
  shipsFrom: string | null;
  image: string | null;
};

export type AeProductDetail = {
  productId: string;
  title: string;
  descriptionHtml: string | null;
  categoryId: string | null;
  images: string[];
  weightGrams: number | null;
  currency: string;
  onSale: boolean;
  specs: { name: string; value: string }[];
  variants: AeVariant[];
};

export function parseAeProduct(data: J): AeProductDetail {
  const resp = obj(data.aliexpress_ds_product_get_response);
  const r = obj(resp.result);
  const base = obj(r.ae_item_base_info_dto);
  const productId = s(base.product_id);
  if (!productId) throw new Error(s(resp.rsp_msg) ?? "Produit AliExpress introuvable ou indisponible dans le pays de livraison");
  const media = obj(r.ae_multimedia_info_dto);
  const images = (s(media.image_urls) ?? "").split(";").map((u) => u.trim()).filter((u) => /^https:\/\//.test(u));
  const pkg = obj(r.package_info_dto);
  const kg = Number(s(pkg.gross_weight));
  const currency = s(base.currency_code) ?? "EUR";
  const variants = list(r.ae_item_sku_info_dtos).map((sku): AeVariant => {
    const props = list(sku.ae_sku_property_dtos);
    const options: Record<string, string> = {};
    let shipsFrom: string | null = null;
    let image: string | null = null;
    for (const p of props) {
      const name = s(p.sku_property_name) ?? "Option";
      const value = s(p.property_value_definition_name) ?? s(p.sku_property_value) ?? "";
      if (String(p.sku_property_id) === SHIPS_FROM_PROPERTY_ID || /ships?\s*from/i.test(name)) shipsFrom = countryCode(s(p.sku_property_value) ?? value);
      else options[name] = value;
      if (!image && s(p.sku_image)?.startsWith("https://")) image = s(p.sku_image);
    }
    const stock = Number(s(sku.sku_available_stock) ?? s(sku.ipm_sku_stock));
    const offer = amountToCents(s(sku.offer_sale_price));
    return {
      skuId: s(sku.sku_id) ?? s(sku.id) ?? "",
      skuAttr: s(sku.sku_attr) ?? s(sku.id) ?? "",
      name: Object.values(options).filter(Boolean).join(" / ") || "Standard",
      options,
      priceCents: offer && offer > 0 ? offer : amountToCents(s(sku.sku_price)),
      currency: s(sku.currency_code) ?? currency,
      stock: Number.isFinite(stock) ? stock : null,
      shipsFrom,
      image,
    };
  }).filter((v) => v.skuId);
  return {
    productId,
    title: s(base.subject) ?? "",
    descriptionHtml: s(base.detail) ?? s(base.mobile_detail),
    categoryId: s(base.category_id),
    images,
    weightGrams: Number.isFinite(kg) && kg > 0 ? Math.round(kg * 1000) : null,
    currency,
    onSale: !s(base.product_status_type) || s(base.product_status_type) === "onSelling",
    specs: list(obj(r.ae_item_properties)).map((p) => ({ name: s(p.attr_name) ?? "", value: s(p.attr_value) ?? "" })).filter((p) => p.name && p.value),
    variants,
  };
}

/** Variantes expédiées depuis un pays autorisé (par défaut : l'UE). Sans indication, la variante part de Chine. */
export function variantsShippedFrom<T extends { shipsFrom: string | null }>(variants: T[], allowed: Set<string>): T[] {
  return variants.filter((v) => allowed.has(v.shipsFrom ?? "CN"));
}

// ─────────── Transport ───────────

export type AeFreightOption = { code: string; company: string; feeCents: number; currency: string; minDays: number | null; maxDays: number | null; from: string | null };

/**
 * Frais de transport d'une option : 0 si livraison gratuite, sinon le montant affiché (shipping_fee_format,
 * ex. « €2,99 ») ou, à défaut, shipping_fee_cent (montant en unités malgré son nom, ex. « 2.99 »).
 */
export function freightFeeCents(o: J): number | null {
  if (o.free_shipping === true || o.free_shipping === "true") return 0;
  return amountToCents(s(o.shipping_fee_format)) ?? amountToCents(s(o.shipping_fee_cent));
}

export function parseAeFreight(data: J): AeFreightOption[] {
  const r = obj(obj(data.aliexpress_ds_freight_query_response).result);
  if (r.success === false || r.success === "false") throw new Error(s(r.msg) ?? "Aucune livraison possible vers ce pays");
  const num = (v: unknown) => (s(v) == null || !Number.isFinite(Number(s(v))) ? null : Number(s(v)));
  return list(r.delivery_options)
    .map((o) => ({ o, fee: freightFeeCents(o) }))
    .filter((x) => s(x.o.code) && x.fee != null)
    .map(({ o, fee }) => ({
      code: s(o.code)!,
      company: s(o.company) ?? s(o.code)!,
      feeCents: fee!,
      currency: s(o.shipping_fee_currency) ?? "EUR",
      minDays: num(o.min_delivery_days),
      maxDays: num(o.max_delivery_days),
      from: countryCode(o.ship_from_country),
    }))
    .sort((a, b) => a.feeCents - b.feeCents || (a.maxDays ?? 99) - (b.maxDays ?? 99));
}

/** Option retenue : la moins chère annonçant au plus `maxDays` jours ; sinon aucune (délai non compétitif). */
export function pickFreight(options: AeFreightOption[], maxDays: number): AeFreightOption | null {
  return options.find((o) => o.maxDays != null && o.maxDays <= maxDays) ?? null;
}

// ─────────── Catégories ───────────

export type AeCategory = { externalId: string; name: string; level: number; parentExternalId: string | null; path: string };

export function parseAeCategories(data: J): AeCategory[] {
  const resp = obj(data.aliexpress_ds_category_get_response);
  const raw = list(obj(obj(obj(resp.resp_result).result).categories)).map((c) => ({ id: s(c.category_id), name: s(c.category_name), parent: s(c.parent_category_id) }));
  const byId = new Map(raw.filter((c) => c.id && c.name).map((c) => [c.id!, c]));
  const out: AeCategory[] = [];
  for (const c of byId.values()) {
    const chain: string[] = [];
    let cur: typeof c | undefined = c;
    for (let i = 0; cur && i < 6; i++) {
      chain.unshift(cur.name!);
      cur = cur.parent && cur.parent !== "0" ? byId.get(cur.parent) : undefined;
    }
    const parent = c.parent && c.parent !== "0" && byId.has(c.parent) ? c.parent : null;
    out.push({ externalId: c.id!, name: c.name!, level: Math.min(chain.length, 3), parentExternalId: parent, path: chain.join(" › ") });
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

// ─────────── Recherche ───────────

export type AeSearchItem = { productId: string; title: string; image: string | null; priceCents: number | null; currency: string; orders: number | null; rating: string | null };

export function parseAeSearch(data: J): { items: AeSearchItem[]; total: number | null } {
  const resp = obj(data.aliexpress_ds_text_search_response);
  const d = obj(resp.data);
  const items = list(d.products).map((p) => ({
    productId: s(p.itemId) ?? s(p.product_id) ?? "",
    title: s(p.title) ?? s(p.product_title) ?? "",
    image: s(p.itemMainPic) ?? s(p.product_main_image_url),
    priceCents: amountToCents(s(p.targetSalePrice) ?? s(p.salePrice) ?? s(p.target_sale_price)),
    currency: s(p.targetSalePriceCurrency) ?? s(p.salePriceCurrency) ?? "EUR",
    orders: Number.isFinite(Number(p.orders)) ? Number(p.orders) : null,
    rating: s(p.evaluateRate),
  })).filter((p) => p.productId);
  const total = Number(d.totalCount);
  return { items, total: Number.isFinite(total) ? total : null };
}

/** Identifiant produit depuis un lien AliExpress (…/item/1005004638293060.html) ou un identifiant seul. */
export function aeProductIdFrom(input: string): string | null {
  const t = input.trim();
  if (/^\d{6,20}$/.test(t)) return t;
  let u: URL;
  try {
    u = new URL(t);
  } catch {
    return null;
  }
  if (!/(^|\.)aliexpress\.[a-z.]{2,6}$/i.test(u.hostname)) return null;
  const m = u.pathname.match(/\/(?:item|i)\/(?:[^/]*\/)?(\d{6,20})\.html/) ?? u.search.match(/[?&](?:productId|product_id|itemId|item_id)=(\d{6,20})/);
  return m?.[1] ?? null;
}
