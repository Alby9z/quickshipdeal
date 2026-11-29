import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { UniverseGrid, loadUniverses } from "@/components/shop/universe-grid";

export const metadata: Metadata = { title: "Catégories", description: "Toutes les catégories de produits QuickShipDeals.", alternates: { canonical: "/categories" } };
export const revalidate = 300;

export default async function Page() {
  const universes = await loadUniverses();
  return (
    <>
      <PageHeader eyebrow="Explorer" title="Catégories" />
      <div className="container-page mt-10">
        {universes.length === 0 ? (
          <EmptyState icon={<Layers className="size-7" aria-hidden />} title="Les catégories arrivent bientôt" />
        ) : (
          <UniverseGrid universes={universes} />
        )}
      </div>
    </>
  );
}
