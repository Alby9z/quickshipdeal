import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import Link from "next/link";
import { UniverseSymbol } from "@/components/flight/symbol";
import { Eye, ImageOff, Star } from "lucide-react";
import type { ProductCardData } from "@/modules/catalog/repository";
import { formatEuros } from "@/lib/money";
import { Badge } from "@/components/ui/misc";
import { AddToCartButton } from "./add-to-cart-button";
import { customerReference } from "@/modules/catalog/public-reference";
import { DealIn } from "./deal-in";

export const AVAILABILITY_LABELS = {
  IN_STOCK: { label: "En stock", tone: "green" },
  LOW_STOCK: { label: "Stock limité", tone: "amber" },
  ON_ORDER: { label: "Sur commande", tone: "electric" },
  OUT_OF_STOCK: { label: "Rupture", tone: "red" },
  DISCONTINUED: { label: "Indisponible", tone: "neutral" },
} as const;

/** Carte produit : toutes les données proviennent de la base (prix, avis, disponibilité). */
export function ProductCard({ product, priority = false }: { product: ProductCardData; priority?: boolean }) {
  const avail = AVAILABILITY_LABELS[product.availability];
  const purchasable = product.availability !== "OUT_OF_STOCK" && product.availability !== "DISCONTINUED";
  return (
    <article className="air-product group relative flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-lift">
      <Link href={`/produit/${product.slug}`} draggable={false} className="relative block aspect-square overflow-hidden bg-surface" aria-label={product.name}>
        {product.image ? (
          <Image src={product.image.url} unoptimized={!isAllowedImageUrl(product.image.url)} alt={product.image.alt} fill sizes="(min-width:1280px) 17vw, (min-width:1024px) 20vw, (min-width:768px) 25vw, 50vw" className="object-cover transition duration-500 group-hover:scale-105" priority={priority} />
        ) : (
          <div className="air-empty">
            {product.category ? <UniverseSymbol slug={product.category.slug} /> : <ImageOff aria-hidden />}
            <span>Photo indisponible</span>
          </div>
        )}
        <div className="absolute left-1.5 top-1.5 flex flex-col gap-1 sm:left-2 sm:top-2">
          {product.price.onSale && product.price.discountPercent ? <Badge tone="orange" className="bg-orange-500 px-2 text-[10px] text-white ring-0 sm:text-xs">−{product.price.discountPercent} %</Badge> : null}
          {product.isNew && <Badge tone="night" className="px-2 text-[10px] sm:text-xs">Nouveau</Badge>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-2.5 sm:p-3">
        <div className="flex items-center justify-between gap-2 text-[11px] leading-tight text-muted">
          <span className="truncate">{product.category?.name ?? "—"}</span>
          {customerReference(product.sku) && <span className="hidden min-w-0 truncate font-mono sm:inline">Réf. {customerReference(product.sku)}</span>}
        </div>
        <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-night-900 sm:text-[13px]">
          <Link href={`/produit/${product.slug}`} className="air-open hover:text-electric-500" draggable={false}>{product.name}</Link>
        </h3>
        {product.ratingAverage != null && (
          <p className="flex items-center gap-1 text-[11px] text-muted">
            <Star className="size-3 fill-orange-500 text-orange-500" aria-hidden />
            <span className="font-semibold text-night-900">{product.ratingAverage.toFixed(1)}</span>
            <span>({product.ratingCount} avis)</span>
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-1.5 pt-0.5">
          <div className="min-w-0">
            <p className="text-sm font-extrabold leading-tight text-night-900 sm:text-base">{formatEuros(product.price.unitCents)}</p>
            {product.price.compareAtCents && <p className="text-[11px] leading-tight text-muted line-through">{formatEuros(product.price.compareAtCents)}</p>}
          </div>
          <Badge tone={avail.tone} className="shrink-0 px-1.5 py-0 text-[10px] sm:text-[11px]">{avail.label}</Badge>
        </div>
        <div className="relative z-[2] flex items-center gap-1.5 pt-1">
          {product.hasVariants ? (
            <Link href={`/produit/${product.slug}`} aria-disabled={!purchasable} draggable={false} className="inline-flex h-8 min-w-0 flex-1 items-center whitespace-nowrap justify-center rounded-lg bg-night-900 px-2 text-xs font-semibold text-white hover:bg-electric-500">
              {purchasable ? <>Choisir<span className="sr-only"> une option</span></> : "Indisponible"}
            </Link>
          ) : (
            <AddToCartButton productId={product.id} disabled={!purchasable} size="sm" className="min-w-0 flex-1" buttonClassName="h-8 gap-1.5 rounded-lg px-2 text-xs [&_svg]:size-3.5" label={<>Ajouter<span className="sr-only"> au panier</span></>} />
          )}
          <Link href={`/produit/${product.slug}`} aria-label="Voir le produit" title="Voir le produit" draggable={false} className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-line text-night-900 hover:bg-surface">
            <Eye className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}

/** wide : pleine largeur (6 colonnes sur grand écran). narrow : à côté d'une colonne de filtres. */
export function ProductGrid({ products, itemClassName, layout = "wide" }: { products: ProductCardData[]; itemClassName?: string; layout?: "wide" | "narrow" }) {
  return (
    <DealIn className={layout === "wide" ? "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6" : "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4"}>
      {products.map((p, i) => (itemClassName ? <div key={p.id} className={itemClassName}><ProductCard product={p} priority={i < 4} /></div> : <ProductCard key={p.id} product={p} priority={i < 4} />))}
    </DealIn>
  );
}
