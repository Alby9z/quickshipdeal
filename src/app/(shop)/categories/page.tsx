import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { SeoSection } from "@/components/shop/seo-section";
import { CATEGORIES_TEXT } from "@/modules/seo/page-content";
import { Layers } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { UniverseGrid, loadUniverses } from "@/components/shop/universe-grid";

export const metadata: Metadata = pageMetadata({
  title: "Toutes les catégories de produits",
  description: "Parcourez toutes les catégories QuickShipDeals : maison, high-tech, sport, beauté, mode et accessoires du quotidien. Prix TTC et livraison suivie.",
  path: "/categories",
});
export const revalidate = 300;

export default async function Page() {
  const universes = await loadUniverses();
  return (
    <>
      <PageHeader eyebrow="Explorer" title="Toutes nos catégories" description="Maison, high-tech, sport, beauté, mode et accessoires du quotidien : choisissez un univers pour voir ses produits." />
      <div className="container-page mt-10">
        {universes.length === 0 ? (
          <EmptyState icon={<Layers className="size-7" aria-hidden />} title="Les catégories arrivent bientôt" />
        ) : (
          <UniverseGrid universes={universes} />
        )}
      </div>
      <SeoSection id="a-propos-categories">{CATEGORIES_TEXT}</SeoSection>
    </>
  );
}
