"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Menu } from "lucide-react";
import type { NavCategory } from "@/modules/catalog/repository";
import { cn } from "@/lib/utils";

type NavLink = { href: string; label: string };

/** Ferme le menu quand un lien du panneau est choisi (y compris vers la page déjà ouverte). */
function closeOnLink(close: () => void) {
  return (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a")) close();
  };
}

/** Ferme un menu au clic extérieur, à la touche Échap et au changement de page. */
function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  const pathname = usePathname();
  useEffect(() => close(), [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close, ref]);
}

/**
 * Bouton « Boutique » de la barre principale (ordinateur).
 * Même apparence que les autres liens ; au clic, ouvre un panneau univers → sous-catégories.
 */
export function DesktopShopMenu({ label, categories, className }: { label: string; categories: NavCategory[]; className: string }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(categories[0]?.id ?? null);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  useDismiss(open, () => setOpen(false), ref);

  const current = categories.find((c) => c.id === active) ?? categories[0];

  return (
    <div ref={ref}>
      <button
        type="button"
        className={cn(className, "inline-flex items-center gap-1", open && "bg-surface")}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div id={panelId} onClick={closeOnLink(() => setOpen(false))} className="absolute inset-x-0 top-full z-50 border-b border-line bg-white shadow-lift">
          <div className="container-page grid grid-cols-[18rem_1fr] gap-6 py-6">
            <ul className="space-y-0.5 border-r border-line pr-4" aria-label="Univers">
              {categories.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(c.id)}
                    onFocus={() => setActive(c.id)}
                    onClick={() => setActive(c.id)}
                    aria-current={current?.id === c.id ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition",
                      current?.id === c.id ? "bg-surface text-night-900" : "text-night-900/80 hover:bg-surface",
                    )}
                  >
                    {c.name}
                    {c.children.length > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted" aria-hidden />}
                  </button>
                </li>
              ))}
              <li className="mt-2 border-t border-line pt-2">
                <Link href="/boutique" className="block rounded-lg px-3 py-2 text-sm font-semibold text-electric-500 hover:bg-surface">
                  Toute la boutique
                </Link>
              </li>
            </ul>
            {current && (
              <div>
                <div className="mb-3 flex items-baseline justify-between gap-4">
                  <p className="font-display text-lg font-extrabold text-night-900">{current.name}</p>
                  <Link href={`/categorie/${current.slug}`} className="shrink-0 text-sm font-semibold text-electric-500 hover:underline">
                    Voir tout l&apos;univers
                  </Link>
                </div>
                {current.children.length > 0 ? (
                  <ul className="grid grid-cols-2 gap-x-6 gap-y-0.5 xl:grid-cols-3">
                    {current.children.map((s) => (
                      <li key={s.id}>
                        <Link href={`/categorie/${s.slug}`} className="block rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-surface hover:text-night-900">
                          {s.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">Aucune sous-catégorie pour le moment.</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Menu mobile (icône ☰) : liens principaux, « Boutique » en accordéon univers → sous-catégories. */
export function MobileMenu({ nav, categories }: { nav: NavLink[]; categories: NavCategory[] }) {
  const [open, setOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  useDismiss(open, () => setOpen(false), ref);

  const link = "block rounded-lg px-3 py-2 text-sm font-medium hover:bg-surface";
  return (
    <div ref={ref} className="relative lg:hidden">
      <button
        type="button"
        className="grid size-10 cursor-pointer place-items-center rounded-xl hover:bg-surface"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        <Menu aria-hidden />
      </button>
      {open && (
        <div id={panelId} onClick={closeOnLink(() => setOpen(false))} className="absolute left-0 top-12 z-50 max-h-[calc(100dvh-6rem)] w-72 overflow-y-auto rounded-2xl border border-line bg-white p-3 shadow-lift">
          {nav.map((n) =>
            n.href === "/boutique" && categories.length > 0 ? (
              <div key={n.href}>
                <button type="button" className={cn(link, "flex w-full items-center justify-between")} aria-expanded={shopOpen} onClick={() => setShopOpen((o) => !o)}>
                  {n.label}
                  <ChevronDown className={cn("size-4 text-muted transition-transform", shopOpen && "rotate-180")} aria-hidden />
                </button>
                {shopOpen && (
                  <div className="mb-1 ml-2 border-l border-line pl-2">
                    <Link href="/boutique" className="block rounded-lg px-3 py-2 text-sm font-semibold text-electric-500 hover:bg-surface">
                      Toute la boutique
                    </Link>
                    {categories.map((c) => (
                      <div key={c.id}>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-surface"
                          aria-expanded={expanded === c.id}
                          onClick={() => setExpanded((e) => (e === c.id ? null : c.id))}
                        >
                          {c.name}
                          <ChevronDown className={cn("size-3.5 shrink-0 text-muted transition-transform", expanded === c.id && "rotate-180")} aria-hidden />
                        </button>
                        {expanded === c.id && (
                          <div className="ml-3 border-l border-line pl-2">
                            <Link href={`/categorie/${c.slug}`} className="block rounded-lg px-3 py-1.5 text-sm font-medium text-night-900 hover:bg-surface">
                              Tout l&apos;univers
                            </Link>
                            {c.children.map((s) => (
                              <Link key={s.id} href={`/categorie/${s.slug}`} className="block rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-surface hover:text-night-900">
                                {s.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <Link key={n.href} href={n.href} className={link}>
                {n.label}
              </Link>
            ),
          )}
        </div>
      )}
    </div>
  );
}
