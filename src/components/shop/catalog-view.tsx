import Link from "next/link";
import { PackageSearch, SlidersHorizontal, X } from "lucide-react";
import { getNavCategories, listProducts, type CatalogQuery } from "@/modules/catalog/repository";
import { bestsellerRanking } from "@/modules/catalog/bestsellers";
import { ProductCard } from "./product-card";
import { Results } from "@/components/flight/results";
import { EmptyState } from "@/components/ui/misc";
import { formatEuros } from "@/lib/money";

export { NEW_ARRIVALS_DAYS, newArrivalsSince, pageWindow, parseCatalogParams, type SearchParams } from "@/modules/catalog/catalog-params";
import { NEW_ARRIVALS_DAYS, SORTS, SORT_LABELS, one, pageWindow, parseCatalogParams, qs, type SearchParams } from "@/modules/catalog/catalog-params";

/**
 * Catalogue filtrable : filtres et tri en paramètres d'URL (indexables, partageables, sans JS).
 * `lockedSort` : la page impose son ordre (ex. classement des ventes) et propose seulement les tris par prix.
 */
export async function CatalogView({ basePath, searchParams, defaults = {}, hideCategoryFilter = false, hideNewFilter = false, emptyTitle, emptyText, heading = "Tous les produits" }: {
  basePath: string;
  /** Titre H2 de la liste : garantit une hiérarchie H1 → H2 → H3 (cartes produit) sans niveau sauté. */
  heading?: string;
  searchParams: SearchParams;
  defaults?: Partial<CatalogQuery>;
  hideCategoryFilter?: boolean;
  hideNewFilter?: boolean;
  emptyTitle?: string;
  emptyText?: string;
}) {
  const query = parseCatalogParams(searchParams, defaults);
  const ranked = defaults.sort === "ranking";
  // « Meilleures ventes » comme tri : seulement s'il existe un vrai classement des ventes payées.
  const ranking = ranked ? null : await bestsellerRanking();
  const canSortPopular = !!ranking?.enough;
  if (query.sort === "popular") {
    if (ranking?.enough) Object.assign(query, { ids: ranking.entries.map((e) => e.productId), sort: "ranking" });
    else query.sort = "newest";
  }
  if (ranked && query.sort !== "price_asc" && query.sort !== "price_desc") query.sort = "ranking";

  const [result, universes] = await Promise.all([listProducts(query), hideCategoryFilter ? Promise.resolve([]) : getNavCategories()]);
  const sortOptions = ranked
    ? ([["", "Meilleures ventes"], ["price_asc", SORT_LABELS.price_asc], ["price_desc", SORT_LABELS.price_desc]] as const)
    : SORTS.filter((s) => s !== "popular" || canSortPopular).map((s) => [s, SORT_LABELS[s]] as const);
  const currentSort = ranked ? (query.sort === "ranking" ? "" : query.sort) : query.sort;
  const catName = universes.flatMap((u) => [u, ...u.children]).find((c) => c.slug === query.category)?.name;

  const chips: { label: string; href: string }[] = [];
  if (query.q) chips.push({ label: `« ${query.q} »`, href: `${basePath}${qs(searchParams, { q: undefined, page: undefined })}` });
  if (!hideCategoryFilter && query.category && catName) chips.push({ label: catName, href: `${basePath}${qs(searchParams, { categorie: undefined, page: undefined })}` });
  if (query.minPrice != null) chips.push({ label: `Dès ${formatEuros(query.minPrice)}`, href: `${basePath}${qs(searchParams, { min: undefined, page: undefined })}` });
  if (query.maxPrice != null) chips.push({ label: `Jusqu'à ${formatEuros(query.maxPrice)}`, href: `${basePath}${qs(searchParams, { max: undefined, page: undefined })}` });
  if (query.available) chips.push({ label: "Disponible", href: `${basePath}${qs(searchParams, { dispo: undefined, page: undefined })}` });
  if (query.onSale && !defaults.onSale) chips.push({ label: "En promotion", href: `${basePath}${qs(searchParams, { promo: undefined, page: undefined })}` });
  if (one(searchParams.nouveau) === "1" && !defaults.publishedSince) chips.push({ label: "Nouveautés", href: `${basePath}${qs(searchParams, { nouveau: undefined, page: undefined })}` });

  const renderFilters = (id: string, className: string) => (
    <form action={basePath} className={className}>
      <p className="flex items-center gap-2 font-bold text-night-900"><SlidersHorizontal className="size-4" aria-hidden /> Filtres</p>
      {query.q && <input type="hidden" name="q" value={query.q} />}
      {!hideCategoryFilter && universes.length > 0 && (
        <div>
          <label htmlFor={`${id}-cat`} className="mb-1.5 block text-sm font-medium">Catégorie</label>
          <select id={`${id}-cat`} name="categorie" defaultValue={query.category ?? ""} className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm">
            <option value="">Toutes</option>
            {universes.map((u) => (
              <optgroup key={u.slug} label={u.name}>
                <option value={u.slug}>Tout l&apos;univers {u.name} ({u.count})</option>
                {u.children.map((c) => <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>)}
              </optgroup>
            ))}
          </select>
        </div>
      )}
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Prix (€)</legend>
        <div className="flex items-center gap-2">
          <input name="min" inputMode="decimal" placeholder="Min" defaultValue={one(searchParams.min)} aria-label="Prix minimum" className="h-10 w-full rounded-xl border border-line px-3 text-sm" />
          <span className="text-muted">–</span>
          <input name="max" inputMode="decimal" placeholder="Max" defaultValue={one(searchParams.max)} aria-label="Prix maximum" className="h-10 w-full rounded-xl border border-line px-3 text-sm" />
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="dispo" value="1" defaultChecked={query.available} className="accent-orange-500" /> Disponible uniquement</label>
      {!defaults.onSale && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="promo" value="1" defaultChecked={query.onSale} className="accent-orange-500" /> En promotion</label>}
      {!defaults.publishedSince && !hideNewFilter && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="nouveau" value="1" defaultChecked={one(searchParams.nouveau) === "1"} className="accent-orange-500" /> Nouveautés ({NEW_ARRIVALS_DAYS} derniers jours)</label>}
      <div>
        <label htmlFor={`${id}-sort`} className="mb-1.5 block text-sm font-medium">Trier par</label>
        <select id={`${id}-sort`} name="tri" defaultValue={currentSort} className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm">
          {sortOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div className="flex gap-2">
        <button className="h-10 flex-1 rounded-xl bg-night-900 text-sm font-semibold text-white hover:bg-night-800">Appliquer</button>
        <Link href={basePath} className="grid h-10 place-items-center rounded-xl border border-line px-3 text-sm">Réinitialiser</Link>
      </div>
    </form>
  );
  const noFilter = !query.q && !query.category && chips.length === 0;
  return (
    <div className="container-page mt-8 grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
      <aside>
        <details className="group rounded-2xl border border-line bg-white shadow-card lg:hidden">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-5 font-bold text-night-900">
            <span className="flex items-center gap-2"><SlidersHorizontal className="size-4" aria-hidden /> Filtres et tri{chips.length > 0 && <span className="rounded-full bg-orange-500 px-2 text-xs text-white">{chips.length}</span>}</span>
            <span className="text-sm font-normal text-muted group-open:hidden">Afficher</span>
          </summary>
          {renderFilters("fm", "space-y-5 border-t border-line p-5")}
        </details>
        <div className="hidden lg:block">{renderFilters("fd", "sticky top-36 space-y-5 rounded-2xl border border-line bg-white p-5 shadow-card")}</div>
      </aside>
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-base font-bold text-night-900">
            {heading} <span className="text-sm font-normal text-muted" aria-live="polite">({result.total} produit{result.total > 1 ? "s" : ""})</span>
          </h2>
          {chips.map((c) => (
            <Link key={c.label} href={c.href} className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-night-900 hover:border-orange-500" aria-label={`Retirer le filtre ${c.label}`}>
              {c.label} <X className="size-3" aria-hidden />
            </Link>
          ))}
        </div>
        {result.items.length === 0 ? (
          <EmptyState icon={<PackageSearch className="size-7" aria-hidden />} title={emptyTitle ?? (result.total === 0 && noFilter ? "Catalogue en préparation" : "Aucun produit ne correspond")}>
            {emptyText ?? (result.total === 0 && noFilter ? "Les premiers produits arrivent bientôt." : "Essayez d'élargir vos filtres ou votre recherche.")}
          </EmptyState>
        ) : (
          <>
            <Results key={result.items.map(p=>p.id).join("/")}>
              {result.items.map((p,i)=><ProductCard key={p.id} product={p} priority={i<4} />)}
            </Results>
            {result.pages > 1 && (
              <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="Pagination">
                {result.page > 1 && <Link rel="prev" href={`${basePath}${qs(searchParams, { page: String(result.page - 1) })}`} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:bg-surface">Précédent</Link>}
                {pageWindow(result.page, result.pages).map((p, i) =>
                  p === "…" ? <span key={`e${i}`} className="px-1 text-muted">…</span> : (
                    <Link key={p} href={`${basePath}${qs(searchParams, { page: p === 1 ? undefined : String(p) })}`} aria-current={p === result.page ? "page" : undefined} className={`grid size-10 place-items-center rounded-xl text-sm font-semibold ${p === result.page ? "bg-night-900 text-white" : "border border-line hover:bg-surface"}`}>{p}</Link>
                  ),
                )}
                {result.page < result.pages && <Link rel="next" href={`${basePath}${qs(searchParams, { page: String(result.page + 1) })}`} className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600">Suivant</Link>}
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
