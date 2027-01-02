import "server-only";
import { cjRequest } from "./client";

/** Catégorie CJ aplatie (arbre à 3 niveaux : seul le 3e niveau porte un categoryId officiel). */
export type CjCategory = { externalId: string; name: string; level: 1 | 2 | 3; parentExternalId: string | null; path: string };

type RawCategoryTree = {
  categoryFirstId?: string;
  categoryFirstName: string;
  categoryFirstList?: {
    categorySecondId?: string;
    categorySecondName: string;
    categorySecondList?: { categoryId: string; categoryName: string }[];
  }[];
}[];

const SEP = " › ";

/**
 * Normalise GET /product/getCategory. Les niveaux 1 et 2 n'ont pas toujours d'identifiant :
 * on leur en donne un stable, dérivé de leur nom (préfixé pour ne jamais heurter un id CJ).
 */
export function flattenCjCategories(tree: RawCategoryTree): CjCategory[] {
  const out: CjCategory[] = [];
  for (const first of tree ?? []) {
    const id1 = first.categoryFirstId || `l1:${first.categoryFirstName}`;
    out.push({ externalId: id1, name: first.categoryFirstName, level: 1, parentExternalId: null, path: first.categoryFirstName });
    for (const second of first.categoryFirstList ?? []) {
      const id2 = second.categorySecondId || `l2:${first.categoryFirstName}/${second.categorySecondName}`;
      const path2 = first.categoryFirstName + SEP + second.categorySecondName;
      out.push({ externalId: id2, name: second.categorySecondName, level: 2, parentExternalId: id1, path: path2 });
      for (const third of second.categorySecondList ?? []) {
        if (!third.categoryId) continue;
        out.push({ externalId: third.categoryId, name: third.categoryName, level: 3, parentExternalId: id2, path: path2 + SEP + third.categoryName });
      }
    }
  }
  return out;
}

export async function fetchCjCategories(): Promise<CjCategory[]> {
  return flattenCjCategories(await cjRequest<RawCategoryTree>("/product/getCategory"));
}

// ─────────── Produits ───────────

/** Prix CJ : texte en USD, parfois une fourchette « 1.20 -- 3.40 ». On garde le minimum. */
export function parseUsdCents(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v * 100) : null;
  if (typeof v !== "string") return null;
  const nums = v.match(/\d+(?:\.\d+)?/g)?.map(Number).filter(Number.isFinite) ?? [];
  return nums.length ? Math.round(Math.min(...nums) * 100) : null;
}

export type CjProductSummary = {
  pid: string;
  name: string;
  sku: string;
  image: string | null;
  priceUsdCents: number | null;
  categoryId: string | null;
  inventory: number | null;
};

type RawListV2 = {
  pageNumber?: number;
  totalRecords?: number;
  totalPages?: number;
  content?: { productList?: Record<string, unknown>[] }[];
};

const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : v == null ? null : String(v));
const n = (v: unknown) => (v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

/** Recherche dans le catalogue CJ (GET /product/listV2). */
export async function searchCjProducts(params: { keyWord?: string; categoryId?: string; page?: number; size?: number }) {
  const data = await cjRequest<RawListV2>("/product/listV2", {
    query: { keyWord: params.keyWord, categoryId: params.categoryId, page: params.page ?? 1, size: params.size ?? 20 },
  });
  const items: CjProductSummary[] = (data?.content ?? []).flatMap((c) => c.productList ?? []).map((p) => ({
    pid: String(p.id ?? p.pid ?? ""),
    name: s(p.nameEn) ?? s(p.productNameEn) ?? "Sans nom",
    sku: s(p.sku) ?? s(p.productSku) ?? "",
    image: s(p.bigImage) ?? s(p.productImage),
    priceUsdCents: parseUsdCents(p.sellPrice ?? p.nowPrice),
    categoryId: s(p.categoryId),
    inventory: n(p.warehouseInventoryNum ?? p.totalVerifiedInventory),
  })).filter((p) => p.pid);
  return { items, page: data?.pageNumber ?? params.page ?? 1, totalPages: data?.totalPages ?? 1, total: data?.totalRecords ?? items.length };
}

export type CjVariant = {
  vid: string;
  sku: string;
  name: string;
  image: string | null;
  priceUsdCents: number | null;
  weightGrams: number | null;
  options: Record<string, string>;
  inventory: number | null;
};

export type CjProductDetail = {
  pid: string;
  name: string;
  sku: string;
  description: string | null;
  images: string[];
  categoryId: string | null;
  weightGrams: number | null;
  priceUsdCents: number | null;
  variants: CjVariant[];
  raw: unknown;
};

function parseImages(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String).filter((u) => u.startsWith("http"));
  if (typeof v === "string") {
    try {
      const arr = JSON.parse(v);
      if (Array.isArray(arr)) return arr.map(String).filter((u) => u.startsWith("http"));
    } catch {
      /* liste séparée par des virgules */
    }
    return v.split(/[,;]\s*/).filter((u) => u.startsWith("http"));
  }
  return [];
}

/** Options d'une variante : CJ donne la clé (« Color-Size ») et la valeur (« Red-XL »). */
function parseOptions(keyLabel: string | null, value: string | null): Record<string, string> {
  if (!value) return {};
  const keys = keyLabel?.split("-") ?? [];
  const values = value.split("-");
  if (keys.length === values.length && keys.length > 0) return Object.fromEntries(keys.map((k, i) => [k.trim(), (values[i] ?? "").trim()]));
  return { Variante: value };
}

function variantInventory(v: Record<string, unknown>): number | null {
  const inv = v.inventories;
  // Liste absente ou vide : stock inconnu, jamais supposé nul.
  if (!Array.isArray(inv) || !inv.length) return n(v.inventoryNum ?? v.variantInventory);
  return inv.reduce((sum: number, i: Record<string, unknown>) => sum + (n(i.totalInventory) ?? 0), 0);
}

type RawPidInventory = { variantInventories?: { vid?: string; inventory?: { totalInventory?: unknown }[] }[] };

/** Stock réel par variante (GET /product/stock/getInventoryByPid) : somme de tous les entrepôts. */
export function parseVariantInventories(data: RawPidInventory | null | undefined): Map<string, number> {
  const out = new Map<string, number>();
  for (const v of data?.variantInventories ?? []) {
    if (!v.vid || !Array.isArray(v.inventory)) continue;
    out.set(String(v.vid), v.inventory.reduce((sum, i) => sum + (n(i.totalInventory) ?? 0), 0));
  }
  return out;
}

/**
 * Détail produit (GET /product/query?pid=…) : images, description, variantes, prix fournisseur.
 * Le stock n'est lu à part que si le détail ne le donne pas pour toutes les variantes (un appel CJ de moins).
 * Si cette lecture échoue, le stock reste inconnu (null) plutôt que d'être supposé.
 */
/** Stock réel des variantes d'un produit CJ (vide si la lecture échoue : stock inconnu, jamais supposé). */
export async function getCjStock(pid: string): Promise<Map<string, number>> {
  try {
    return parseVariantInventories(await cjRequest<RawPidInventory>("/product/stock/getInventoryByPid", { query: { pid } }));
  } catch {
    return new Map();
  }
}

/** Complète le stock des variantes d'un détail lu sans stock. */
export function withStock(detail: CjProductDetail, stock: Map<string, number>): CjProductDetail {
  return { ...detail, variants: detail.variants.map((v) => ({ ...v, inventory: v.inventory ?? stock.get(v.vid) ?? null })) };
}

export async function getCjProduct(pid: string, opts: { stock?: boolean } = {}): Promise<CjProductDetail> {
  const p = await cjRequest<Record<string, unknown>>("/product/query", { query: { pid } });
  const rawVariants = (p.variants as Record<string, unknown>[] | undefined) ?? [];
  const stockKnown = rawVariants.length > 0 && rawVariants.every((v) => variantInventory(v) != null);
  const stock = opts.stock === false || stockKnown ? new Map<string, number>() : await getCjStock(String(p.pid ?? pid));
  const keyLabel = s(p.productKeyEn) ?? s(p.variantKeyEn);
  const variants: CjVariant[] = rawVariants.map((v) => ({
    vid: String(v.vid ?? ""),
    sku: s(v.variantSku) ?? String(v.vid ?? ""),
    name: s(v.variantNameEn) ?? s(v.variantName) ?? s(v.variantKey) ?? "Variante",
    image: s(v.variantImage),
    priceUsdCents: parseUsdCents(v.variantSellPrice),
    weightGrams: n(v.variantWeight),
    options: parseOptions(keyLabel, s(v.variantKey)),
    inventory: variantInventory(v) ?? stock.get(String(v.vid ?? "")) ?? null,
  })).filter((v) => v.vid);
  return {
    pid: String(p.pid ?? pid),
    name: s(p.productNameEn) ?? s(p.productName) ?? "Sans nom",
    sku: s(p.productSku) ?? String(p.pid ?? pid),
    description: s(p.description),
    images: [...new Set([...(s(p.bigImage) ? [s(p.bigImage)!] : []), ...parseImages(p.productImageSet ?? p.productImage)])],
    categoryId: s(p.categoryId),
    weightGrams: n(p.productWeight),
    priceUsdCents: parseUsdCents(p.sellPrice),
    variants,
    raw: p,
  };
}
