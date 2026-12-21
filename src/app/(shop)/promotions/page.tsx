import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { SeoSection } from "@/components/shop/seo-section";
import { PROMOTIONS_TEXT } from "@/modules/seo/page-content";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = pageMetadata({
  title: "Promotions et bons plans du moment",
  description: "Toutes les promotions QuickShipDeals en cours : réductions réelles et datées sur la maison, le high-tech, le sport et la mode. Prix TTC, paiement sécurisé.",
  path: "/promotions",
});
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <>
      <PageHeader eyebrow="Offres" title="Promotions en cours" description="Uniquement des réductions réelles et datées." />
      <CatalogView basePath="/promotions" searchParams={await searchParams} defaults={{ onSale: true }} heading="Produits en promotion" />
      <SeoSection id="a-propos-promotions">{PROMOTIONS_TEXT}</SeoSection>
    </>
  );
}
