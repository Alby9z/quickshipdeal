import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { SeoSection } from "@/components/shop/seo-section";
import { BESTSELLERS_TEXT } from "@/modules/seo/page-content";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ProductGrid } from "@/components/shop/product-card";
import { bestsellerRanking } from "@/modules/catalog/bestsellers";
import { db } from "@/lib/db";
import { productCardInclude, publicProductWhere, toCard } from "@/modules/catalog/repository";

export const metadata: Metadata = pageMetadata({
  title: "Meilleures ventes du moment",
  description: "Les meilleures ventes QuickShipDeals : les produits les plus achetés, classés d'après les commandes réellement payées. Maison, high-tech, sport et plus.",
  path: "/meilleures-ventes",
});
export const dynamic = "force-dynamic";

/**
 * Meilleures ventes : classement par quantités vendues sur les 90 derniers jours, commandes payées uniquement
 * (hors annulations, remboursements totaux, paiements échoués et commandes de test).
 * Sans ventes suffisantes, aucun classement n'est inventé : une sélection éditoriale, présentée comme telle, est proposée.
 */
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [sp, ranking] = await Promise.all([searchParams, bestsellerRanking()]);
  if (ranking.enough) {
    return (
      <>
        <PageHeader eyebrow="Popularité" title="Meilleures ventes" description={`Classement des quantités réellement achetées et payées ces ${ranking.days} derniers jours.`} />
        <CatalogView basePath="/meilleures-ventes" searchParams={sp} defaults={{ sort: "ranking", ids: ranking.entries.map((e) => e.productId) }} hideNewFilter heading="Le classement des ventes" />
        <SeoSection id="a-propos-meilleures-ventes">{BESTSELLERS_TEXT}</SeoSection>
      </>
    );
  }
  const picks = await db.product.findMany({ where: { AND: [publicProductWhere(), { isFeatured: true }] }, include: productCardInclude, orderBy: [{ name: "asc" }], take: 12 });
  return (
    <>
      <PageHeader eyebrow="Popularité" title="Meilleures ventes" description="Le classement s'affichera dès que la boutique aura suffisamment de commandes payées." />
      <div className="container-page mt-10">
        <EmptyState icon={<BarChart3 className="size-7" aria-hidden />} title="Pas encore de classement des ventes">
          Nous n&apos;affichons un classement qu&apos;à partir de ventes réelles. En attendant, découvrez <Link href="/nouveautes" className="font-semibold text-electric-500 hover:underline">nos nouveautés</Link> ou <Link href="/promotions" className="font-semibold text-electric-500 hover:underline">les promotions en cours</Link>.
        </EmptyState>
        {picks.length > 0 && (
          <section className="mt-12" aria-labelledby="selection-equipe">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">Sélection éditoriale</p>
            <h2 id="selection-equipe" className="mt-1 text-2xl font-extrabold">Les coups de cœur de l&apos;équipe</h2>
            <p className="mb-6 mt-1 text-sm text-muted">Produits choisis par notre équipe. Ce n&apos;est pas un classement des ventes.</p>
            <ProductGrid products={picks.map(toCard)} />
          </section>
        )}
      </div>
      <SeoSection id="a-propos-meilleures-ventes">{BESTSELLERS_TEXT}</SeoSection>
    </>
  );
}
