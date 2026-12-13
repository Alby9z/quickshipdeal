"use client";

import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Gift, Menu, ShoppingBag } from "lucide-react";
import type { NavCategory } from "@/modules/catalog/repository";
import { cn } from "@/lib/utils";

type NavLink = { href: string; label: string };
/** Lien de saison affiché dans le menu Boutique (ex. sélection de Noël), absent hors saison. */
export type SeasonLink = { href: string; label: string } | null;

function SeasonItem({ link, className }: { link: SeasonLink; className: string }) {
  if (!link) return null;
  return (
    <Link href={link.href} className={cn("flex items-center gap-2 rounded-lg text-sm font-semibold text-[#b3121f] hover:bg-red-50", className)}>
      <Gift className="size-4 shrink-0" aria-hidden />
      {link.label}
    </Link>
  );
}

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

/** Vignette carrée de catégorie : même taille partout, image recadrée sans déformation (object-cover). */
function Thumb({ src, size, className }: { src: string | null; size: number; className?: string }) {
  return (
    <span className={cn("relative block shrink-0 overflow-hidden rounded-lg border border-line bg-surface", className)} style={{ width: size, height: size }}>
      {src ? <Image src={src} unoptimized={!isAllowedImageUrl(src)} alt="" fill sizes={`${size * 2}px`} className="object-cover" /> : <ShoppingBag className="absolute inset-0 m-auto size-1/2 text-muted" aria-hidden />}
    </span>
  );
}

/**
 * Bouton « Boutique » de la barre principale (ordinateur).
 * Même apparence que les autres liens ; au clic, ouvre un panneau univers → sous-catégories.
 */
export function DesktopShopMenu({ label, categories, className, season = null }: { label: string; categories: NavCategory[]; className: string; season?: SeasonLink }) {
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
          <div className="container-page grid max-h-[calc(100dvh-8rem)] grid-cols-[17rem_1fr] gap-6 overflow-y-auto py-6">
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
                      "flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm font-semibold transition",
                      current?.id === c.id ? "bg-surface text-night-900" : "text-night-900/80 hover:bg-surface",
                    )}
                  >
                    <Thumb src={c.imageUrl} size={32} />
                    <span className="min-w-0 flex-1">{c.name}</span>
                    {c.children.length > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted" aria-hidden />}
                  </button>
                </li>
              ))}
              <li className="mt-2 border-t border-line pt-2">
                <Link href="/boutique" className="block rounded-lg px-3 py-2 text-sm font-semibold text-electric-500 hover:bg-surface">
                  Toute la boutique
                </Link>
              </li>
              {season && (
                <li>
                  <SeasonItem link={season} className="px-3 py-2" />
                </li>
              )}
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
                  <ul className="grid grid-cols-3 gap-3 xl:grid-cols-4">
                    {current.children.map((s) => (
                      <li key={s.id}>
                        <Link href={`/categorie/${s.slug}`} className="group flex h-full flex-col overflow-hidden rounded-xl border border-line transition hover:border-night-900/30 hover:shadow-card">
                          <span className="relative block aspect-[4/3] w-full overflow-hidden bg-surface">
                            {s.imageUrl ? (
                              <Image src={s.imageUrl} unoptimized={!isAllowedImageUrl(s.imageUrl)} alt="" fill sizes="(min-width:1280px) 220px, 260px" className="object-cover transition duration-300 group-hover:scale-105" />
                            ) : (
                              <ShoppingBag className="absolute inset-0 m-auto size-8 text-muted" aria-hidden />
                            )}
                          </span>
                          <span className="flex flex-1 items-center justify-between gap-2 px-3 py-2">
                            <span className="text-sm font-semibold leading-tight text-night-900">{s.name}</span>
                            <span className="shrink-0 text-xs text-muted">{s.count}</span>
                          </span>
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
export function MobileMenu({ nav, categories, season = null }: { nav: NavLink[]; categories: NavCategory[]; season?: SeasonLink }) {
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
        <div id={panelId} onClick={closeOnLink(() => setOpen(false))} className="absolute left-0 top-12 z-50 max-h-[calc(100dvh-6rem)] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-3 shadow-lift">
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
                    <SeasonItem link={season} className="min-h-11 px-3" />
                    {categories.map((c) => (
                      <div key={c.id}>
                        <button
                          type="button"
                          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm font-semibold hover:bg-surface"
                          aria-expanded={expanded === c.id}
                          onClick={() => setExpanded((e) => (e === c.id ? null : c.id))}
                        >
                          <Thumb src={c.imageUrl} size={36} />
                          <span className="min-w-0 flex-1">{c.name}</span>
                          <ChevronDown className={cn("size-3.5 shrink-0 text-muted transition-transform", expanded === c.id && "rotate-180")} aria-hidden />
                        </button>
                        {expanded === c.id && (
                          <div className="mb-2 ml-2 border-l border-line pl-2">
                            <Link href={`/categorie/${c.slug}`} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-night-900 hover:bg-surface">
                              Tout l&apos;univers
                            </Link>
                            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                              {c.children.map((s) => (
                                <Link key={s.id} href={`/categorie/${s.slug}`} className="flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-1 text-sm text-muted hover:bg-surface hover:text-night-900">
                                  <Thumb src={s.imageUrl} size={32} />
                                  <span className="min-w-0 leading-tight">{s.name}</span>
                                </Link>
                              ))}
                            </div>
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
