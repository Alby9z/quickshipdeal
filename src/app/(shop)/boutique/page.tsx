import type { Metadata } from "next";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import { PageHeader } from "@/components/ui/misc";
import { UniverseGrid, loadUniverses } from "@/components/shop/universe-grid";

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
    </>
  );
}
