import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { SeoSection } from "@/components/shop/seo-section";
import { CATEGORIES_TEXT } from "@/modules/seo/page-content";
import { Layers } from "lucide-react";
import { EmptyState } from "@/components/ui/misc";
import { Voyage } from "@/components/flight/voyage";
import { rayonStops } from "@/components/flight/rayon-stops";
import { homeRayons } from "@/modules/catalog/repository";

export const metadata: Metadata = pageMetadata({
  title: "Toutes les catégories de produits",
  description: "Parcourez toutes les catégories QuickShipDeals : maison, high-tech, sport, beauté, mode et accessoires du quotidien. Prix TTC et livraison suivie.",
  path: "/categories",
});
export const revalidate = 300;

export default async function Page() {
  const rayons = await homeRayons();
  return (
    <>
      <h1 className="sr-only">Tous nos rayons</h1>
      {rayons.length ? <Voyage stops={rayonStops(rayons)} /> : <EmptyState icon={<Layers className="size-7" aria-hidden />} title="Les catégories arrivent bientôt" />}
      <SeoSection id="a-propos-categories">{CATEGORIES_TEXT}</SeoSection>
    </>
  );
}
