import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { SeoSection } from "@/components/shop/seo-section";
import { SELECTION_TEXT } from "@/modules/seo/page-content";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = pageMetadata({
  title: "Notre sélection : coups de cœur",
  description: "Notre sélection de produits coups de cœur : des articles choisis par l'équipe QuickShipDeals pour la maison, le high-tech, le sport et le quotidien.",
  path: "/selection",
});
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <>
      <PageHeader eyebrow="Recommandés" title="Notre sélection" description="Les produits choisis par l'équipe QuickShipDeals." />
      <CatalogView basePath="/selection" searchParams={await searchParams} defaults={{ featured: true }} heading="Les produits de notre sélection" />
      <SeoSection id="a-propos-selection">{SELECTION_TEXT}</SeoSection>
    </>
  );
}
