import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { SeoSection } from "@/components/shop/seo-section";
import { SHOP_TEXT } from "@/modules/seo/page-content";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import { PageHeader } from "@/components/ui/misc";
import { getNavCategories } from "@/modules/catalog/repository";
import { UniverseSymbol } from "@/components/flight/symbol";
import Link from "next/link";
import { NewsletterForm } from "@/components/shop/newsletter-form";

export const metadata: Metadata = pageMetadata({
  title: "Boutique : tous nos produits en ligne",
  description:
    "Tous les produits QuickShipDeals en un seul endroit : filtrez par catégorie, prix et disponibilité. Prix TTC, paiement sécurisé et livraison suivie.",
  path: "/boutique",
});

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params, universes] = await Promise.all([searchParams, getNavCategories()]);
  // Les univers ne s'affichent qu'en arrivant sur la boutique, pas pendant un filtrage ou une pagination.
  const showUniverses = universes.length > 0 && Object.keys(params).length === 0;
  return (
    <>
      <PageHeader eyebrow="Catalogue" title="La boutique" description="Tous nos produits, mis à jour en temps réel." />
      {showUniverses && (
        <section className="container-page mt-10" aria-labelledby="univers">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="univers" className="text-xl font-extrabold">
              Nos univers
            </h2>
            <Link href="/categories" className="text-sm font-bold hover:underline">
              Toutes les catégories →
            </Link>
          </div>
          <div className="air-departments">
            {universes.map((c) => (
              <Link key={c.slug} href={`/categorie/${c.slug}`}>
                <UniverseSymbol slug={c.slug} />
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}
      <CatalogView basePath="/boutique" searchParams={params} />
      {showUniverses && <SeoSection id="a-propos-boutique">{SHOP_TEXT}</SeoSection>}
      <section className="container-page mt-16" aria-labelledby="nl-boutique">
        <div className="grid grid-cols-1 items-center gap-6 rounded-3xl border border-line bg-white p-6 shadow-card md:grid-cols-2 sm:p-8 [&>*]:min-w-0">
          <div>
            <h2 id="nl-boutique" className="text-xl font-extrabold">
              Être prévenu des nouveautés et des offres
            </h2>
            <p className="mt-1 text-sm text-muted">Un e-mail au maximum par semaine, désinscription en un clic.</p>
          </div>
          <NewsletterForm source="boutique" compact />
        </div>
      </section>
    </>
  );
}
