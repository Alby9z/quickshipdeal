"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Loader2, PackageSearch, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { addCartSelectionAction } from "@/actions/cart";
import type { CategoryPage } from "@/app/api/catalogue/rayon/route";
import { ProductCard } from "@/components/shop/product-card";
import { UniverseCard } from "@/components/shop/universe-card";
import { formatEuros } from "@/lib/money";
import { Shelf } from "./shelf";
import styles from "./storefront.module.css";

type Category = { slug: string; name: string; count: number; coverUrl: string | null };
type Pick = { variantId: string | null; name: string };

export function CategoryShelf({ categories }: { categories: Category[] }) {
  const [category, setCategory] = useState<Category | null>(null);
  return (
    <>
      <Shelf label="Rayons" compact>
        {categories.map((item) => (
          <li key={item.slug}>
            <UniverseCard {...item} onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              setCategory(item);
            }} />
          </li>
        ))}
      </Shelf>
      {category && createPortal(<CategoryDialog key={category.slug} category={category} onClose={() => setCategory(null)} />, document.body)}
    </>
  );
}

function CategoryDialog({ category, onClose }: { category: Category; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const scrollPosition = useRef(0);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [catalog, setCatalog] = useState<CategoryPage | null>(null);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState<Map<string, Pick>>(() => new Map());
  const [options, setOptions] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const element = dialog.current!;
    if (element.open) return;
    scrollPosition.current = window.scrollY;
    window.scrollTo({ top: scrollPosition.current, behavior: "instant" });
    element.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ categorie: category.slug, page: String(page) });
    fetch(`/api/catalogue/rayon?${params}`, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error(response.status === 404 ? "Ce rayon n’est plus disponible." : "Impossible de charger ce rayon.");
      const data: CategoryPage = await response.json();
      if (controller.signal.aborted) return;
      if (data.page > data.pages) {
        setPage(data.pages);
        return;
      }
      setCatalog(data);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Impossible de charger ce rayon.");
    });
    return () => controller.abort();
  }, [category.slug, page, attempt]);

  function changePage(next: number) {
    setPage(next);
    setCatalog(null);
    setLoadError("");
    content.current?.focus({ preventScroll: true });
    content.current?.scrollTo({ top: 0 });
  }

  function addSelection() {
    const picks = [...selected];
    setStatus("");
    setErrors([]);
    startTransition(async () => {
      try {
        const result = await addCartSelectionAction(picks.map(([productId, { variantId }]) => ({ productId, variantId })));
        if (!result.ok || !result.data) {
          setErrors([result.ok ? "Impossible d’ajouter la sélection." : result.error]);
          return;
        }
        const { added, rejected, limited } = result.data;
        setSelected((previous) => new Map([...previous].filter(([id]) => !added.includes(id))));
        if (added.length) setStatus(`${added.length} produit${added.length === 1 ? " ajouté" : "s ajoutés"} au panier.${limited ? " Quantité ajustée au stock disponible." : ""}`);
        const names = new Map(picks);
        setErrors(rejected.map(({ productId, error }) => `${names.get(productId)?.name} · ${error}`));
      } catch {
        setErrors(["Impossible d’ajouter la sélection. Vérifiez votre panier avant de réessayer."]);
      }
    });
  }

  const count = catalog?.total ?? category.count;

  return (
    <dialog
      ref={dialog}
      className={styles.categoryDialog}
      data-storefront-category
      aria-labelledby="titre-rayon"
      onClose={() => {
        window.scrollTo({ top: scrollPosition.current, behavior: "instant" });
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className={styles.dialogLayout}>
        <header className={styles.dialogHeader}>
          <div>
            <p className={styles.kicker}>Catégories <span aria-hidden> / </span> {count} produit{count === 1 ? "" : "s"}</p>
            <h2 id="titre-rayon">{category.name}</h2>
            <Link href={`/categorie/${category.slug}`} className={styles.textLink}>Voir les filtres du rayon <ArrowRight size={15} aria-hidden /></Link>
          </div>
          <button type="button" className={styles.roundButton} aria-label="Fermer le rayon" onClick={() => dialog.current?.close()}><X size={21} aria-hidden /></button>
        </header>
        <div ref={content} tabIndex={-1} className={styles.dialogBody} aria-busy={!catalog && !loadError}>
          {loadError ? (
            <div className={styles.empty}>
              <p role="alert">{loadError}</p>
              <button type="button" className={styles.secondaryButton} onClick={() => { setLoadError(""); setAttempt((value) => value + 1); }}>Réessayer</button>
            </div>
          ) : !catalog ? (
            <p role="status" className={styles.empty}><Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> Chargement des produits…</p>
          ) : catalog.items.length ? (
            <>
              <ul className={styles.dialogProducts}>
                {catalog.items.map((product) => {
                  const variants = catalog.choices[product.id] ?? [];
                  const chosen = selected.get(product.id);
                  const variantId = chosen?.variantId ?? options[product.id] ?? "";
                  const available = product.availability !== "OUT_OF_STOCK" && product.availability !== "DISCONTINUED";
                  const selectable = available && (!product.hasVariants || variants.some(({ id }) => id === variantId));
                  return (
                    <li key={product.id}>
                      <ProductCard product={product} selection={
                        <div className={styles.pickControls}>
                          {product.hasVariants && variants.length > 0 && (
                            <select
                              aria-label={`Option pour ${product.name}`}
                              value={variantId}
                              disabled={pending}
                              onChange={(event) => {
                                const id = event.target.value;
                                setOptions((previous) => ({ ...previous, [product.id]: id }));
                                if (chosen) setSelected((previous) => {
                                  const next = new Map(previous);
                                  if (id) next.set(product.id, { ...chosen, variantId: id });
                                  else next.delete(product.id);
                                  return next;
                                });
                              }}
                            >
                              <option value="">Choisir une option</option>
                              {variants.map(({ id, label, unitCents }) => <option key={id} value={id}>{label} · {formatEuros(unitCents)}</option>)}
                            </select>
                          )}
                          <label>
                            <input
                              type="checkbox"
                              aria-label={`Sélectionner ${product.name}`}
                              checked={!!chosen}
                              disabled={pending || (!chosen && (!selectable || selected.size >= 24))}
                              onChange={(event) => {
                                const checked = event.target.checked;
                                setSelected((previous) => {
                                  const next = new Map(previous);
                                  if (checked) next.set(product.id, { variantId: variantId || null, name: product.name });
                                  else next.delete(product.id);
                                  return next;
                                });
                              }}
                            />
                            {!available || (product.hasVariants && !variants.length) ? "Indisponible" : chosen ? "Sélectionné" : "Sélectionner"}
                          </label>
                        </div>
                      } />
                    </li>
                  );
                })}
              </ul>
              {catalog.pages > 1 && (
                <nav aria-label="Pages du rayon" className={styles.pagination}>
                  <button type="button" className={styles.roundButton} disabled={page === 1} aria-label="Page précédente" onClick={() => changePage(page - 1)}><ArrowLeft size={17} aria-hidden /></button>
                  <span>Page {page} sur {catalog.pages}</span>
                  <button type="button" className={styles.roundButton} disabled={page === catalog.pages} aria-label="Page suivante" onClick={() => changePage(page + 1)}><ArrowRight size={17} aria-hidden /></button>
                </nav>
              )}
            </>
          ) : (
            <p className={styles.empty}><PackageSearch aria-hidden /> Aucun produit disponible dans ce rayon.</p>
          )}
        </div>
        <footer className={styles.dialogFooter}>
          <div className={styles.selectionStatus}>
            <p>{selected.size} produit{selected.size === 1 ? " sélectionné" : "s sélectionnés"}</p>
            {selected.size === 24 && <p>24 produits maximum par ajout.</p>}
            <p role="status">{status}</p>
            {errors.length > 0 && <ul role="alert">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
          </div>
          <div className={styles.dialogActions}>
            {status && <Link className={styles.textLink} href="/panier">Voir le panier</Link>}
            <button type="button" className={styles.primaryButton} disabled={!selected.size || pending} onClick={addSelection}>
              {pending ? <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <ShoppingBag size={17} aria-hidden />}
              {pending ? "Ajout en cours…" : "Ajouter la sélection"}
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
