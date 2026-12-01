import type { Metadata } from "next";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Notre sélection", description: "Les produits recommandés par l'équipe QuickShipDeals.", alternates: { canonical: "/selection" } };
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <>
      <PageHeader eyebrow="Recommandés" title="Notre sélection" description="Les produits choisis par l'équipe QuickShipDeals." />
      <CatalogView basePath="/selection" searchParams={await searchParams} defaults={{ featured: true }} />
    </>
  );
}
