"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Clock, Expand, Heart, ImageOff, Minus, Plus } from "lucide-react";
import { AddToCartButton } from "./add-to-cart-button";
import { ImageLightbox } from "./image-lightbox";
import { toggleWishlistAction } from "@/actions/account";
import { formatEuros } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/misc";
import {
  findVariant,
  initialSelection,
  selectValue,
  selectionForImage,
  valueState,
  type BuyVariant,
  type GalleryImage,
  type OptionAxis,
  type Selection,
} from "@/modules/catalog/product-options";

const AVAILABILITY = {
  IN_STOCK: { label: "En stock", tone: "green" },
  LOW_STOCK: { label: "Stock limité", tone: "amber" },
  ON_ORDER: { label: "Sur commande", tone: "electric" },
  OUT_OF_STOCK: { label: "Rupture de stock", tone: "red" },
  DISCONTINUED: { label: "Indisponible", tone: "neutral" },
} as const;

type Offer = Omit<BuyVariant, "id" | "label" | "options" | "image">;

export type ProductDetailProps = {
  productId: string;
  productName: string;
  images: GalleryImage[];
  axes: OptionAxis[];
  variants: BuyVariant[];
  /** Offre du produit sans variante (ou valeurs par défaut). */
  baseOffer: Offer;
  inWishlist: boolean;
  priceNote: string;
  leadTime: string | null;
  /** En-tête (catégorie, titre, avis, accroche) rendu côté serveur. */
  header: React.ReactNode;
  /** Bloc de réassurance rendu côté serveur. */
  footer: React.ReactNode;
};

/** Fiche produit interactive : la galerie, le prix, le stock et le panier suivent la variante réellement choisie. */
export function ProductDetail({ productId, productName, images, axes, variants, baseOffer, inWishlist, priceNote, leadTime, header, footer }: ProductDetailProps) {
  const [selection, setSelection] = useState<Selection>(() => initialSelection(variants));
  const [active, setActive] = useState(() => findVariant(variants, initialSelection(variants))?.image ?? 0);
  const [lightbox, setLightbox] = useState(false);
  const [qty, setQty] = useState(1);
  const variant = variants.length ? findVariant(variants, selection) : null;
  const offer: Offer = variant ?? baseOffer;
  const canBuy = offer.available && (variants.length === 0 || Boolean(variant));

  const applySelection = useCallback(
    (next: Selection, opts: { syncImage?: boolean } = { syncImage: true }) => {
      setSelection(next);
      const v = findVariant(variants, next);
      if (opts.syncImage !== false && v?.image != null) setActive(v.image);
      if (v) setQty((q) => Math.max(1, Math.min(q, v.maxQty || 1)));
      // Lien partageable vers la variante choisie, sans recharger la page.
      if (v && typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("variante", v.id);
        window.history.replaceState(window.history.state, "", url);
      }
    },
    [variants],
  );

  // Variante demandée dans l'URL (?variante=…), lue après l'hydratation pour garder la page statique.
  useEffect(() => {
    const id = new URL(window.location.href).searchParams.get("variante");
    if (id && variants.some((v) => v.id === id)) applySelection(initialSelection(variants, id));
  }, [applySelection, variants]);

  const showImage = (i: number) => {
    setActive(i);
    const next = selectionForImage(axes, variants, selection, i);
    if (next) applySelection(next, { syncImage: false });
  };

  return (
    <div className="container-page mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
      <ProductGallery images={images} active={active} onSelect={showImage} onOpen={() => setLightbox(true)} productName={productName} />
      {lightbox && <ImageLightbox images={images} index={active} onIndexChange={showImage} onClose={() => setLightbox(false)} />}

      <section aria-label="Informations et achat" className="min-w-0">
        {header}
        <div className="mt-6 rounded-2xl border border-white/10 bg-night-950 p-5 text-white shadow-card sm:p-6">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1" data-testid="product-price">
            <p className="text-3xl font-extrabold tabular-nums text-white sm:text-4xl">{formatEuros(offer.unitCents)}</p>
            {offer.compareAtCents && (
              <>
                <p className="pb-1 text-white/50 line-through tabular-nums">{formatEuros(offer.compareAtCents)}</p>
                {offer.discountPercent ? <Badge tone="orange" className="mb-1.5 bg-orange-500 text-white ring-0">−{offer.discountPercent} %</Badge> : null}
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-white/65">{priceNote}</p>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" data-testid="product-stock">
            <Badge tone={AVAILABILITY[offer.availability].tone}>{AVAILABILITY[offer.availability].label}</Badge>
            {offer.stockHint && <span className="font-medium text-amber-300">{offer.stockHint}</span>}
            {leadTime && offer.available && <span className="flex items-center gap-1.5 text-white/70"><Clock className="size-4" aria-hidden /> Livraison estimée : {leadTime}</span>}
          </div>

          {axes.length > 0 && (
            <div className="mt-5 space-y-5">
              {axes.map((axis) => (
                <OptionPicker key={axis.key} axis={axis} axisOrder={axes.map((a) => a.key)} images={images} variants={variants} selection={selection} onPick={(value) => applySelection(selectValue(variants, selection, axis.key, value))} />
              ))}
            </div>
          )}

          <PurchaseRow productId={productId} variantId={variant?.id ?? null} canBuy={canBuy} qty={qty} setQty={setQty} maxQty={offer.maxQty} inWishlist={inWishlist} />
          {variants.length > 0 && variant && !variant.available && (
            <p className="mt-3 text-sm text-red-300" role="status">Cette variante est indisponible pour le moment : choisissez une autre option.</p>
          )}
        </div>
        {footer}
      </section>
    </div>
  );
}

function ProductGallery({ images, active, onSelect, onOpen, productName }: { images: GalleryImage[]; active: number; onSelect: (i: number) => void; onOpen: () => void; productName: string }) {
  const count = images.length;
  const img = images[active] ?? images[0];
  const thumbs = useRef<HTMLUListElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  // La miniature active reste visible dans la bande défilante.
  useEffect(() => {
    const el = thumbs.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [active]);

  const go = (delta: number) => onSelect((active + delta + count) % count);
  const label = useMemo(() => (count > 1 ? `Agrandir la photo ${active + 1} sur ${count}` : "Agrandir la photo"), [active, count]);

  if (!img) {
    return (
      <section aria-label="Images du produit">
        <div className="grid aspect-square place-items-center rounded-3xl border border-line bg-surface text-muted"><ImageOff aria-hidden /><span className="sr-only">Pas de photo pour {productName}</span></div>
      </section>
    );
  }
  return (
    <section aria-label="Images du produit" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <div className="group relative">
        <button
          type="button"
          onClick={() => {
            // Un glissement change de photo : il n'ouvre pas la visionneuse.
            if (swiped.current) { swiped.current = false; return; }
            onOpen();
          }}
          aria-label={label}
          data-testid="gallery-main"
          className="relative block aspect-square w-full cursor-zoom-in touch-pan-y overflow-hidden rounded-3xl border border-line bg-white"
          onPointerDown={(e) => { if (e.pointerType !== "mouse") swipe.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={(e) => {
            const s = swipe.current;
            swipe.current = null;
            if (!s || count < 2) return;
            const dx = e.clientX - s.x;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
              swiped.current = true;
              go(dx < 0 ? 1 : -1);
            }
          }}
        >
          <Image key={img.url} src={img.url} unoptimized={!isAllowedImageUrl(img.url)} alt={img.alt} fill priority sizes="(min-width:1024px) 50vw, 100vw" className="object-contain p-2 transition duration-300 sm:p-4" />
          <span className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-night-900/75 px-3 py-1.5 text-xs font-semibold text-white opacity-90 transition sm:opacity-0 sm:group-hover:opacity-100">
            <Expand className="size-3.5" aria-hidden /> Agrandir
          </span>
          {count > 1 && <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold tabular-nums text-night-900 shadow-sm">{active + 1} / {count}</span>}
        </button>
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Photo précédente" className="absolute left-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-night-900 shadow-md transition hover:bg-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"><ChevronLeft className="size-5" /></button>
            <button type="button" onClick={() => go(1)} aria-label="Photo suivante" className="absolute right-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-night-900 shadow-md transition hover:bg-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"><ChevronRight className="size-5" /></button>
          </>
        )}
      </div>
      {count > 1 && (
        <ul ref={thumbs} className="mt-3 flex snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]" aria-label="Miniatures">
          {images.map((im, i) => (
            <li key={im.url} data-index={i} className="shrink-0 snap-start">
              <button type="button" onClick={() => onSelect(i)} aria-label={`Voir la photo ${i + 1}`} aria-current={i === active ? "true" : undefined} className={cn("relative block size-16 overflow-hidden rounded-xl border-2 bg-white transition sm:size-20", i === active ? "border-night-900" : "border-line hover:border-night-900/40")}>
                <Image src={im.url} unoptimized={!isAllowedImageUrl(im.url)} alt="" fill sizes="80px" className="object-contain p-0.5" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OptionPicker({ axis, axisOrder, images, variants, selection, onPick }: { axis: OptionAxis; axisOrder: string[]; images: GalleryImage[]; variants: BuyVariant[]; selection: Selection; onPick: (value: string) => void }) {
  const current = axis.values.find((v) => v.value === selection[axis.key]);
  const withImages = axis.visual && axis.values.some((v) => v.image != null);
  return (
    <fieldset>
      <legend className="mb-2 text-sm">
        <span className="font-semibold text-white">{axis.label}</span>
        {current && <span className="text-white/60"> : <span className="font-medium text-white" data-testid={`selected-${axis.label}`}>{current.label}</span></span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {axis.values.map((val) => {
          const state = valueState(variants, axisOrder, selection, axis.key, val.value);
          const selected = selection[axis.key] === val.value;
          const soldout = state === "soldout";
          const img = val.image != null ? images[val.image] : null;
          return (
            <button
              key={val.value}
              type="button"
              onClick={() => onPick(val.value)}
              aria-pressed={selected}
              aria-label={soldout ? `${val.label} (indisponible)` : val.label}
              title={soldout ? `${val.label} : indisponible` : val.label}
              className={cn(
                "relative inline-flex min-h-11 items-center gap-2 rounded-xl border bg-white text-sm font-medium text-night-900 transition",
                withImages ? "py-1 pl-1 pr-3" : "px-3.5 py-2",
                selected ? "border-orange-500 ring-2 ring-orange-500/50" : "border-white/20 hover:border-orange-500/70",
                soldout && "text-muted",
              )}
            >
              {withImages && (
                <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-surface">
                  {img ? <Image src={img.url} unoptimized={!isAllowedImageUrl(img.url)} alt="" fill sizes="40px" className={cn("object-cover", soldout && "opacity-40 grayscale")} /> : null}
                </span>
              )}
              <span className={cn(soldout && "line-through decoration-1")}>{val.label}</span>
              {soldout && <span className="text-[11px] font-semibold uppercase tracking-wide text-red-600/80 no-underline">Épuisé</span>}
              {selected && !soldout && <Check className="size-3.5 text-night-900" aria-hidden />}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function PurchaseRow({ productId, variantId, canBuy, qty, setQty, maxQty, inWishlist }: { productId: string; variantId: string | null; canBuy: boolean; qty: number; setQty: (fn: (q: number) => number) => void; maxQty: number; inWishlist: boolean }) {
  const [fav, setFav] = useState(inWishlist);
  const [favMsg, setFavMsg] = useState<{ text: string; login: boolean } | null>(null);
  const [favPending, setFavPending] = useState(false);
  const max = Math.max(1, maxQty);
  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-stretch gap-3">
        <div className="flex shrink-0 items-center rounded-xl border border-white/20 bg-white text-night-900" role="group" aria-label="Quantité">
          <button type="button" className="grid size-11 place-items-center disabled:opacity-30" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Diminuer la quantité"><Minus className="size-4" /></button>
          <span className="w-9 text-center font-semibold tabular-nums" aria-live="polite" data-testid="qty">{qty}</span>
          <button type="button" className="grid size-11 place-items-center disabled:opacity-30" onClick={() => setQty((q) => Math.min(max, q + 1))} disabled={qty >= max || !canBuy} aria-label="Augmenter la quantité"><Plus className="size-4" /></button>
        </div>
        <AddToCartButton productId={productId} variantId={variantId} quantity={qty} disabled={!canBuy} className="order-last w-full sm:order-none sm:w-auto sm:flex-1 [&>p]:text-red-300" size="md" label="Ajouter au panier" />
        <button
          type="button"
          aria-pressed={fav}
          aria-label={fav ? "Retirer des favoris" : "Ajouter aux favoris"}
          disabled={favPending}
          onClick={async () => {
            setFavPending(true);
            const r = await toggleWishlistAction(productId);
            setFavPending(false);
            if (r.ok) {
              setFav(Boolean(r.data?.inWishlist));
              setFavMsg({ text: r.data?.inWishlist ? "Ajouté à vos favoris." : "Retiré de vos favoris.", login: false });
            } else setFavMsg({ text: r.error, login: /connectez-vous/i.test(r.error) });
          }}
          className="ml-auto grid size-11 shrink-0 place-items-center rounded-xl border border-white/20 bg-white text-night-900 transition hover:bg-surface sm:ml-0"
        >
          <Heart className={cn("size-5 transition", fav && "fill-orange-500 text-orange-500")} />
        </button>
      </div>
      {favMsg && (
        <p className="mt-2 text-xs text-white/70" role="status">
          {favMsg.text}{" "}
          {favMsg.login && <Link href="/connexion" className="font-semibold text-electric-300 underline">Se connecter</Link>}
        </p>
      )}
    </div>
  );
}
