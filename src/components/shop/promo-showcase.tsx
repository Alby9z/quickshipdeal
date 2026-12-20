import Image from "next/image";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import Link from "next/link";
import { ArrowRight, ImageOff, Tag } from "lucide-react";
import type { ProductCardData } from "@/modules/catalog/repository";
import { formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { DealIn } from "./deal-in";

/**
 * Vitrine des offres de l'accueil : uniquement des réductions réelles en cours,
 * prix barré = prix le plus bas des 30 jours précédant la réduction.
 */
export function PromoShowcase({ products }: { products: ProductCardData[] }) {
  if (products.length === 0) return null;
  const [hero, ...rest] = products;
  return (
    <section className="container-page mt-20" aria-labelledby="offres-du-moment">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">Offres du moment</p>
          <h2 id="offres-du-moment" className="mt-1 text-2xl font-extrabold sm:text-3xl">Promotions en cours</h2>
        </div>
        <Link href="/promotions" className="flex shrink-0 items-center gap-1 text-sm font-semibold text-electric-500 hover:underline">Toutes les offres <ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1.9fr]">
        <DealIn variant="flip" className="grid"><OfferCard product={hero!} large /></DealIn>
        <DealIn className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {rest.slice(0, 6).map((p) => <OfferCard key={p.id} product={p} />)}
        </DealIn>
      </div>
      <p className="mt-3 text-xs text-muted">Prix barré : prix le plus bas pratiqué sur la boutique au cours des 30 jours précédant la réduction.</p>
    </section>
  );
}

function OfferCard({ product, large = false }: { product: ProductCardData; large?: boolean }) {
  const p = product;
  return (
    <article className={`group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lift ${large ? "lg:row-span-2" : ""}`}>
      <Link href={`/produit/${p.slug}`} className={`relative block overflow-hidden bg-surface ${large ? "aspect-square lg:aspect-auto lg:flex-1" : "aspect-square"}`} aria-label={p.name}>
        {p.image ? <Image src={p.image.url} unoptimized={!isAllowedImageUrl(p.image.url)} alt={p.image.alt} fill sizes={large ? "(min-width:1024px) 40vw, 100vw" : "(min-width:768px) 20vw, 50vw"} className="object-cover transition duration-500 group-hover:scale-105" /> : <div className="grid size-full place-items-center text-muted"><ImageOff aria-hidden /></div>}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-night-900 px-2.5 py-1 text-xs font-bold text-white"><Tag className="size-3" aria-hidden /> {p.offer?.label ?? "Promo"}</span>
          {p.price.discountPercent != null && <span className="rounded-full bg-orange-500 px-2.5 py-1 text-xs font-extrabold text-white">−{p.price.discountPercent} %</span>}
        </div>
      </Link>
      <div className={`flex flex-col ${large ? "gap-2" : "gap-1"} ${large ? "p-5" : "p-2.5 sm:p-3"}`}>
        <h3 className={`line-clamp-2 font-semibold leading-snug text-night-900 ${large ? "text-lg" : "text-xs sm:text-[13px]"}`}><Link href={`/produit/${p.slug}`} className="hover:text-electric-500">{p.name}</Link></h3>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className={`font-extrabold text-orange-600 ${large ? "text-2xl" : "text-base"}`}>{formatEuros(p.price.unitCents)}</span>
          {p.price.compareAtCents != null && <span className={`text-muted line-through ${large ? "text-sm" : "text-xs"}`} aria-label={`Prix de référence ${formatEuros(p.price.compareAtCents)}`}>{formatEuros(p.price.compareAtCents)}</span>}
        </div>
        {p.offer?.endsAt && <p className="text-xs text-muted">Jusqu&apos;au {formatDate(p.offer.endsAt)}</p>}
        <Link href={`/produit/${p.slug}`} className={`mt-1 inline-flex items-center justify-center gap-1 rounded-xl bg-orange-500 font-semibold text-white hover:bg-orange-600 ${large ? "h-11 text-sm" : "h-8 rounded-lg text-xs"}`}>Découvrir l&apos;offre <ArrowRight className="size-4" aria-hidden /></Link>
      </div>
    </article>
  );
}
