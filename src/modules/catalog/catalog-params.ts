import type { CatalogQuery } from "./repository";
import { clampInt } from "@/lib/utils";
import { parseEuros } from "@/lib/money";

export type SearchParams = Record<string, string | string[] | undefined>;

/** Fenêtre « Nouveautés » : produits publiés depuis moins de 30 jours. */
export const NEW_ARRIVALS_DAYS = 30;
export const newArrivalsSince = (now = new Date()) => new Date(now.getTime() - NEW_ARRIVALS_DAYS * 86_400_000);

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
function euros(v: string | undefined) {
  if (!v) return undefined;
  try {
    return parseEuros(v);
  } catch {
    return undefined;
  }
}

export const SORTS = ["newest", "price_asc", "price_desc", "popular"] as const;
export const SORT_LABELS: Record<(typeof SORTS)[number], string> = { newest: "Nouveautés", price_asc: "Prix croissant", price_desc: "Prix décroissant", popular: "Meilleures ventes" };

export function parseCatalogParams(sp: SearchParams, defaults: Partial<CatalogQuery> = {}): CatalogQuery {
  const sort = one(sp.tri);
  return {
    ...defaults,
    q: one(sp.q) ?? defaults.q,
    category: one(sp.categorie) ?? defaults.category,
    minPrice: euros(one(sp.min)),
    maxPrice: euros(one(sp.max)),
    available: one(sp.dispo) === "1" || undefined,
    onSale: defaults.onSale || one(sp.promo) === "1" || undefined,
    featured: defaults.featured,
    publishedSince: defaults.publishedSince ?? (one(sp.nouveau) === "1" ? newArrivalsSince() : undefined),
    sort: SORTS.find((s) => s === sort) ?? defaults.sort ?? "newest",
    page: clampInt(one(sp.page), 1, 500, 1),
    perPage: 24,
  };
}

export function qs(sp: SearchParams, patch: Record<string, string | undefined>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) { const x = one(v); if (x) u.set(k, x); }
  for (const [k, v] of Object.entries(patch)) { if (v) u.set(k, v); else u.delete(k); }
  const s = u.toString();
  return s ? `?${s}` : "";
}

/** Numéros de pages affichés : première, dernière, voisines de la page courante, avec ellipses. */
export function pageWindow(page: number, pages: number): (number | "…")[] {
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1]! > 1) out.push("…");
    out.push(p);
  });
  return out;
}

