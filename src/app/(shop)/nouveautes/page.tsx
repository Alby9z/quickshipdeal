import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { SeoSection } from "@/components/shop/seo-section";
import { NEW_ARRIVALS_TEXT } from "@/modules/seo/page-content";
import { CatalogView, NEW_ARRIVALS_DAYS, newArrivalsSince, type SearchParams } from "@/components/shop/catalog-view";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = pageMetadata({
  title: "Nouveautés : derniers produits arrivés",
  description: "Découvrez les nouveautés QuickShipDeals : les derniers produits publiés en maison, high-tech, sport, beauté et mode. Prix TTC et livraison suivie.",
  path: "/nouveautes",
});
export const dynamic = "force-dynamic";

/**
 * Nouveautés : produits publiés depuis moins de 30 jours, du plus récent au plus ancien (date de publication,
 * puis date d'ajout). Une synchronisation fournisseur ne modifie jamais la date de publication :
 * un ancien produit resynchronisé n'apparaît donc pas ici.
 */
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <>
      <PageHeader eyebrow="Nouveautés" title="Fraîchement arrivés" description={`Les produits publiés ces ${NEW_ARRIVALS_DAYS} derniers jours, du plus récent au plus ancien.`} />
      <CatalogView
        basePath="/nouveautes"
        searchParams={await searchParams}
        defaults={{ sort: "newest", publishedSince: newArrivalsSince() }}
        emptyTitle="Pas de nouveauté pour le moment"
        emptyText={`Aucun produit n'a été publié ces ${NEW_ARRIVALS_DAYS} derniers jours avec ces critères.`}
        heading="Les derniers produits arrivés"
      />
      <SeoSection id="a-propos-nouveautes">{NEW_ARRIVALS_TEXT}</SeoSection>
    </>
  );
}
