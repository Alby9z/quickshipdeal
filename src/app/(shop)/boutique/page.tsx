import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { SeoSection } from "@/components/shop/seo-section";
import { SHOP_TEXT } from "@/modules/seo/page-content";
import { CatalogView, type SearchParams } from "@/components/shop/catalog-view";
import { loadUniverses } from "@/components/shop/universe-grid";
import { NewsletterForm } from "@/components/shop/newsletter-form";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ShopSearch } from "@/components/shop/storefront/search";
import { CategoryShelf } from "@/components/shop/storefront/category-shelf";
import styles from "@/components/shop/storefront/storefront.module.css";

export const metadata: Metadata = pageMetadata({
  title: "Boutique : tous nos produits en ligne",
  description: "Tous les produits QuickShipDeals en un seul endroit : filtrez par catégorie, prix et disponibilité. Prix TTC, paiement sécurisé et livraison suivie.",
  path: "/boutique",
});

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params, universes] = await Promise.all([searchParams, loadUniverses()]);
  // Les univers ne s'affichent qu'en arrivant sur la boutique, pas pendant un filtrage ou une pagination.
  const showUniverses = universes.length > 0 && Object.keys(params).length === 0;
  return (
    <>
      <header className="container-page">
        <div className={styles.catalogHeader}>
          <div>
            <p className={styles.kicker}>Catalogue</p>
            <h1>La boutique</h1>
            <p className={styles.description}>Tous nos produits, mis à jour en temps réel.</p>
            <ShopSearch id="recherche-catalogue" initial={typeof params.q === "string" ? params.q : undefined} />
            <Link href="/#boutique" className={`${styles.textLink} mt-2`}>Explorer le parcours de la boutique <ArrowRight size={17} aria-hidden /></Link>
          </div>
        </div>
      </header>
      {showUniverses && (
        <section className="container-page mt-10" aria-labelledby="univers">
          <div className={styles.sectionHeading}>
            <h2 id="univers">Catégories</h2>
            <Link href="/categories" className={styles.textLink}>Tous les rayons <ArrowRight size={17} aria-hidden /></Link>
          </div>
          <CategoryShelf categories={universes.map(({ slug, name, productCount, imageUrl }) => ({ slug, name, count: productCount, coverUrl: imageUrl }))} />
        </section>
      )}
      <CatalogView basePath="/boutique" searchParams={params} />
      {showUniverses && <SeoSection id="a-propos-boutique">{SHOP_TEXT}</SeoSection>}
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
