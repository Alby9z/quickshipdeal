import { fitDescription, fitTitle, PRODUCT_COMPLEMENT } from "@/lib/seo-text";
import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Star } from "lucide-react";import { getApprovedReviews, getProductBySlug, getRelatedProducts } from "@/modules/catalog/repository";
import { getCurrentUser } from "@/modules/auth/session";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { getSetting } from "@/modules/settings/service";
import { AVAILABILITY_LABELS, ProductGrid } from "@/components/shop/product-card";
import { ProductDetail } from "@/components/shop/product-detail";
import { buildProductOptions, simpleOffer, SINGLE_AXIS, variantImageFromRaw } from "@/modules/catalog/product-options";
import { customerReference } from "@/modules/catalog/public-reference";
import { Markdown } from "@/components/shop/markdown";
import { TrackView } from "@/components/shop/recently-viewed";
import { AnalyticsViewItem } from "@/components/shop/analytics-view-item";
import { JsonLd, breadcrumbJsonLd } from "@/modules/seo/jsonld";
import { productJsonLd } from "@/modules/seo/product-jsonld";
import { getAcceptedPaymentMethods } from "@/modules/payments/accepted-methods";
import { AcceptedPaymentMethods } from "@/components/shop/accepted-payment-methods";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return { title: "Produit introuvable" };
  const img = p.images[0];
  return {
    title: fitTitle(p.seo?.title ?? p.name),
    description: p.seo?.description ?? fitDescription(p.shortDescription, PRODUCT_COMPLEMENT),
    alternates: { canonical: `/produit/${p.slug}` },
    robots: p.seo?.noIndex ? { index: false, follow: true } : undefined,
    openGraph: { title: p.name, description: p.seo?.description ?? p.shortDescription ?? undefined, url: `/produit/${p.slug}`, siteName: "QuickShipDeals", locale: "fr_FR", images: img ? [{ url: img.url, alt: p.name }] : undefined, type: "website" },
    twitter: { card: img ? "summary_large_image" : "summary" },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProductBySlug((await params).slug);
  if (!p) notFound();
  const [reviews, related, user, tax, frRate, store, paymentMethods] = await Promise.all([
    getApprovedReviews(p.id),
    getRelatedProducts(p.id, p.primaryCategoryId),
    getCurrentUser(),
    getSetting("tax"),
    db.shippingRate.findFirst({ where: { isActive: true, countries: { has: "FR" } }, orderBy: [{ position: "asc" }, { priceCents: "asc" }], select: { priceCents: true, freeAboveCents: true } }),
    getSetting("store"),
    getAcceptedPaymentMethods(),
  ]);
  const [inWishlist, supplierRows] = await Promise.all([
    user ? db.wishlistItem.findFirst({ where: { productId: p.id, wishlist: { userId: user.id } }, select: { id: true } }).then(Boolean) : false,
    // Données fournisseur (lecture seule) : photo propre à chaque variante et stock connu chez le fournisseur.
    db.supplierProduct.findMany({ where: { productId: p.id }, select: { variantId: true, stockQuantity: true, rawData: true } }),
  ]);
  const avail = AVAILABILITY_LABELS[p.availability];
  const supplierFor = (variantId: string | null) => supplierRows.find((r) => r.variantId === variantId);
  const sellableQty = (inv: { quantity: number; reserved: number } | null | undefined, supplierStock: number | null | undefined) =>
    p.trackInventory && inv ? Math.max(0, inv.quantity - inv.reserved) : (supplierStock ?? null);
  const options = buildProductOptions({
    name: p.name,
    availability: p.availability,
    price: p.price,
    stock: sellableQty(p.inventory, supplierFor(null)?.stockQuantity),
    images: p.images.map((i) => ({ url: i.url, alt: i.alt })),
    variants: p.variants.map((v) => {
      const sp = supplierFor(v.id);
      return { id: v.id, name: v.name, options: v.options, priceCents: v.priceCents, availability: v.availability, stock: sellableQty(v.inventory, sp?.stockQuantity), imageUrl: variantImageFromRaw(sp?.rawData), price: p.priceFor(v) };
    }),
  });
  const reference = customerReference(p.sku);
  const priceNote = [
    tax.vatMode === "FRANCHISE" ? "TVA non applicable, art. 293 B du CGI" : tax.vatMode === "STANDARD" ? "Prix TTC" : "Prix",
    frRate
      ? frRate.freeAboveCents != null
        ? `livraison en France ${formatEuros(frRate.priceCents)}, offerte dès ${formatEuros(frRate.freeAboveCents)} d'achat`
        : `livraison en France ${formatEuros(frRate.priceCents)}`
      : "frais de livraison calculés au panier",
    ...(p.price.onSale && p.saleEndsAt ? [`offre valable jusqu'au ${formatDate(p.saleEndsAt)}`] : []),
  ].join(" · ");
  const COUNTRY: Record<string, string> = { CN: "Chine", FR: "France", DE: "Allemagne", ES: "Espagne", IT: "Italie", PL: "Pologne", CZ: "Tchéquie", GB: "Royaume-Uni", US: "États-Unis" };
  const lead = p.leadTimeMinDays != null ? `${p.leadTimeMinDays}${p.leadTimeMaxDays && p.leadTimeMaxDays !== p.leadTimeMinDays ? `–${p.leadTimeMaxDays}` : ""} jours ouvrés` : null;

  const crumbs = [
    { name: "Accueil", path: "/" },
    ...(p.primaryCategory?.parent ? [{ name: p.primaryCategory.parent.name, path: `/categorie/${p.primaryCategory.parent.slug}` }] : []),
    ...(p.primaryCategory ? [{ name: p.primaryCategory.name, path: `/categorie/${p.primaryCategory.slug}` }] : []),
    { name: p.name, path: `/produit/${p.slug}` },
  ];
  const productLd = productJsonLd({
    url: `${siteUrl()}/produit/${p.slug}`,
    name: p.name,
    description: p.shortDescription,
    sku: reference,
    brand: p.brand,
    images: p.images.map((i) => i.url),
    currency: p.currency,
    priceCents: p.price.unitCents,
    availability: p.availability,
    saleEndsAt: p.saleEndsAt,
    onSale: p.price.onSale,
    ratingAverage: p.ratingAverage,
    ratingCount: p.ratingCount,
    shippingRate: frRate,
    leadTimeMinDays: p.leadTimeMinDays,
    leadTimeMaxDays: p.leadTimeMaxDays,
    returnWindowDays: store.returnWindowDays,
  });

  return (
    <>
      <JsonLd data={[productLd, breadcrumbJsonLd(crumbs)]} />
      <TrackView productId={p.id} slug={p.slug} name={p.name} />
      <AnalyticsViewItem productId={p.id} />
      <nav aria-label="Fil d'Ariane" className="container-page mt-6 flex flex-wrap items-center gap-1 text-xs text-muted">
        {crumbs.map((c, i) => (
          <span key={c.path} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3" aria-hidden />}
            {i < crumbs.length - 1 ? <Link href={c.path} className="hover:text-night-900">{c.name}</Link> : <span aria-current="page" className="text-night-900">{c.name}</span>}
          </span>
        ))}
      </nav>

      <ProductDetail
        productId={p.id}
        productName={p.name}
        images={options.images}
        axes={options.axes}
        variants={options.variants}
        baseOffer={simpleOffer({ name: p.name, availability: p.availability, price: p.price, stock: sellableQty(p.inventory, supplierFor(null)?.stockQuantity), images: [], variants: [] })}
        inWishlist={inWishlist}
        priceNote={priceNote}
        leadTime={lead}
        header={
          <>
            <div className="flex flex-wrap items-center gap-2">
              {p.primaryCategory && <Link href={`/categorie/${p.primaryCategory.slug}`} className="text-xs font-semibold uppercase tracking-wider text-electric-500 hover:text-electric-600">{p.primaryCategory.name}</Link>}
              {reference && <span className="font-mono text-xs text-muted">Réf. {reference}</span>}
            </div>
            <h1 className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl lg:text-4xl">{p.name}</h1>
            {p.ratingCount > 0 && p.ratingAverage != null && (
              <a href="#avis" className="mt-2 inline-flex items-center gap-1.5 text-sm">
                <Star className="size-4 fill-orange-500 text-orange-500" aria-hidden /> <strong>{p.ratingAverage.toFixed(1)}</strong> <span className="text-muted">· {p.ratingCount} avis vérifiés</span>
              </a>
            )}
            {p.shortDescription && <p className="mt-4 leading-relaxed text-muted">{p.shortDescription}</p>}
          </>
        }
        footer={
          <>
            <AcceptedPaymentMethods methods={paymentMethods} className="mt-5" />
            <div className="mt-5 w-full">
             <Image
               src="/icons/trust-badges-3d.webp"
               alt="Paiement sécurisé, suivi de colis et rétractation sous 14 jours"
               width={2100}
               height={450}
               sizes="(max-width: 640px) 100vw, 560px"
               className="h-auto w-full object-contain"
             />
             <Link
               href="/politique-de-retour"
               className="sr-only"
             >
               Consulter la politique de rétractation sous 14 jours
             </Link>
           </div>
            {p.videoUrls.length > 0 && (
              <ul className="mt-4 space-y-1 text-sm">{p.videoUrls.map((v) => <li key={v}><a href={v} target="_blank" rel="noopener noreferrer nofollow" className="text-electric-500 underline">Voir la vidéo du produit</a></li>)}</ul>
            )}
          </>
        }
      />

      <div className="container-page mt-14 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px]">
        <section>
          <h2 className="text-2xl font-extrabold">Description</h2>
          <div className="prose-qsd mt-4 max-w-none leading-relaxed">{p.description ? <Markdown>{p.description}</Markdown> : <p className="text-muted">Description à venir.</p>}</div>
        </section>
        <aside className="h-fit rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Caractéristiques</h2>
          <dl className="mt-3 divide-y divide-line text-sm">
            {[
              ["Référence", reference],
              ["Marque", p.brand],
              ["Poids", p.weightGrams ? `${(p.weightGrams / 1000).toLocaleString("fr-FR")} kg` : null],
              ["Dimensions", p.lengthMm && p.widthMm && p.heightMm ? `${p.lengthMm / 10} × ${p.widthMm / 10} × ${p.heightMm / 10} cm` : null],
              ...options.axes.slice(0, 4).map((a) => [a.key === SINGLE_AXIS ? "Options" : a.label, a.values.slice(0, 12).map((v) => v.label).join(", ") + (a.values.length > 12 ? "…" : "")] as [string, string]),
              ["Disponibilité", avail.label],
              ["Délai de livraison estimé", lead],
              ["Pays d'origine", p.originCountry ? (COUNTRY[p.originCountry] ?? p.originCountry) : null],
              ["Expédié depuis", p.supplier?.shipsFromCountry ? (COUNTRY[p.supplier.shipsFromCountry] ?? p.supplier.shipsFromCountry) : null],
              ["Responsable UE", p.euResponsiblePerson],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="break-words text-right font-medium text-night-900">{v}</dd></div>
              ))}
          </dl>
          {p.safetyInformation && (
            <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900"><p className="font-semibold">Informations de sécurité</p><p className="mt-1 whitespace-pre-line">{p.safetyInformation}</p></div>
          )}
        </aside>
      </div>

      <section id="avis" className="container-page mt-14">
        <h2 className="text-2xl font-extrabold">Avis clients</h2>
        {reviews.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Aucun avis pour le moment. Seuls les clients ayant reçu ce produit peuvent laisser un avis.</p>
        ) : (
          <ul className="mt-5 grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-2xl border border-line p-5">
                <div className="flex items-center gap-1" aria-label={`${r.rating} sur 5`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`size-4 ${i < r.rating ? "fill-orange-500 text-orange-500" : "text-line"}`} aria-hidden />)}</div>
                {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
                <p className="mt-1 text-sm text-ink">{r.body}</p>
                <p className="mt-2 text-xs text-muted">{r.user.name.split(" ")[0]} · achat vérifié · {formatDate(r.createdAt)}</p>
                {r.adminReply && <p className="mt-3 rounded-xl bg-surface p-3 text-xs"><strong>Réponse de QuickShipDeals :</strong> {r.adminReply}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {related.associated.length > 0 && (
        <section className="container-page mt-14"><h2 className="mb-5 text-2xl font-extrabold">Produits associés</h2><ProductGrid products={related.associated} /></section>
      )}
      {related.similar.length > 0 && (
        <section className="container-page mt-14"><h2 className="mb-5 text-2xl font-extrabold">Produits similaires</h2><ProductGrid products={related.similar} /></section>
      )}
    </>
  );
}

