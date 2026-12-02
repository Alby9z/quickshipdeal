import type { Metadata } from "next";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import { PageHeader } from "@/components/ui/misc";
import { UniverseGrid, loadUniverses } from "@/components/shop/universe-grid";
import { NewsletterForm } from "@/components/shop/newsletter-form";

export const metadata: Metadata = { title: "Boutique", description: "Tous les produits QuickShipDeals : filtres par catégorie, prix et disponibilité.", alternates: { canonical: "/boutique" } };

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params, universes] = await Promise.all([searchParams, loadUniverses()]);
  // Les univers ne s'affichent qu'en arrivant sur la boutique, pas pendant un filtrage ou une pagination.
  const showUniverses = universes.length > 0 && Object.keys(params).length === 0;
  return (
    <>
      <PageHeader eyebrow="Catalogue" title="La boutique" description="Tous nos produits, mis à jour en temps réel." />
      {showUniverses && (
        <section className="container-page mt-10" aria-labelledby="univers">
          <h2 id="univers" className="mb-4 text-xl font-extrabold">Nos univers</h2>
          <UniverseGrid universes={universes} />
        </section>
      )}
      <CatalogView basePath="/boutique" searchParams={params} />
      <section className="container-page mt-16" aria-labelledby="nl-boutique">
        <div className="grid grid-cols-1 items-center gap-6 rounded-3xl border border-line bg-white p-6 shadow-card md:grid-cols-2 sm:p-8 [&>*]:min-w-0">
          <div>
            <h2 id="nl-boutique" className="text-xl font-extrabold">Être prévenu des nouveautés et des offres</h2>
            <p className="mt-1 text-sm text-muted">Un e-mail au maximum par semaine, désinscription en un clic.</p>
          </div>
          <NewsletterForm source="boutique" compact />
        </div>
      </section>
    </>
  );
}
