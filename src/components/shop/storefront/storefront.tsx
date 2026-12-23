import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, LayoutGrid, PackageSearch, Store } from "lucide-react";
import { ProductCard } from "@/components/shop/product-card";
import { Snowfall } from "@/components/seasonal/christmas";
import type { homeSections } from "@/modules/catalog/repository";
import { CategoryShelf } from "./category-shelf";
import { ShopJourney } from "./journey";
import { ShopSearch } from "./search";
import { Shelf } from "./shelf";
import styles from "./storefront.module.css";

const TRUST = [
  ["security-shield.webp", "Paiement sécurisé", "Traité par Stripe"],
  ["delivery-truck.webp", "Livraison suivie", "Suivi dès l’expédition"],
  ["return-14-days.webp", "Rétractation 14 jours", "Demande de retour en ligne"],
  ["payment-card.webp", "Prix TTC affichés", "Frais indiqués avant paiement"],
] as const;

const SHOPS = [
  { href: "/selection", title: "La sélection", detail: "Nos coups de cœur du moment", image: "/newsletter/banniere-selection.jpg" },
  { href: "/promotions", title: "Les promotions", detail: "Les offres en cours", image: "/newsletter/banniere-promotions.jpg" },
  { href: "/meilleures-ventes", title: "Les meilleures ventes", detail: "Les produits les plus commandés", image: null },
] as const;

function TrustStrip() {
  return (
    <ul className={styles.trust} aria-label="Les engagements QuickShipDeals">
      {TRUST.map(([file, title, detail]) => (
        <li key={file}>
          <Image src={`/icons/${file}`} alt="" width={42} height={42} />
          <span><strong>{title}</strong><small>{detail}</small></span>
        </li>
      ))}
    </ul>
  );
}

export function Storefront({ catalog, snow }: { catalog: Awaited<ReturnType<typeof homeSections>>; snow: boolean }) {
  return (
    <ShopJourney panels={{
      vitrine: (
        <>
          <div className={styles.hero}>
            {snow && <Snowfall />}
            <div className={styles.heroCopy}>
              <p className={styles.kicker}>
                <Image src="/icons/shop-bag.webp" alt="" width={24} height={24} />
                Boutique en ligne
              </p>
              <h1 id="vitrine-titre">Les bonnes affaires, <em>expédiées vite.</em></h1>
              <p className={styles.description}>Des produits du quotidien, de la maison au high-tech. Paiement sécurisé et suivi du colis jusqu’à la livraison.</p>
              <div className={styles.heroActions}>
                <a className={styles.primaryButton} href="#boutique">Découvrir la boutique <ArrowRight size={18} aria-hidden /></a>
                <Link className={styles.textLink} href="/suivi-commande">Suivre une commande</Link>
              </div>
            </div>
            <figure className={styles.heroVisual}>
              <picture className={styles.poster}>
                <source media="(prefers-reduced-motion: reduce)" srcSet="/og-image.jpg" />
                <Image src="/images/hero-quickshipdeals.gif" alt="QuickShipDeals, produits du quotidien et livraison suivie" width={508} height={336} priority unoptimized />
              </picture>
            </figure>
          </div>
          <TrustStrip />
        </>
      ),
      boutique: (
        <div className={styles.shopPanel}>
          <div>
            <p className={styles.kicker}>{catalog.count} produit{catalog.count === 1 ? "" : "s"} au catalogue</p>
            <h2 id="boutique-titre">La boutique</h2>
            <p className={styles.description}>Maison, high-tech et articles du quotidien. Retrouvez un produit par son nom, sa référence ou un mot-clé.</p>
            <ShopSearch id="parcours-recherche" />
            <div className={styles.heroActions}>
              <Link href="/boutique" className={styles.secondaryButton}>Tous les produits <ArrowRight size={17} aria-hidden /></Link>
              <a href="#categories" className={styles.textLink}>Explorer les catégories <ArrowDown size={16} aria-hidden /></a>
            </div>
          </div>
          <div className={styles.shopVisual} aria-hidden>
            <Image src="/icons/shop-bag.webp" alt="" width={270} height={270} />
          </div>
        </div>
      ),
      categories: (
        <div className={styles.collection}>
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="categories-titre">Catégories</h2>
              <p className={styles.description}>Ouvrez un rayon pour consulter et sélectionner ses produits.</p>
            </div>
            <Link href="/categories" className={styles.textLink}>Tous les rayons <ArrowRight size={17} aria-hidden /></Link>
          </div>
          {catalog.categories.length ? (
            <CategoryShelf categories={catalog.categories.map((category) => ({
              slug: category.slug, name: category.name, count: category._count.primaryProducts, coverUrl: category.coverUrl,
            }))} />
          ) : (
            <div className={styles.empty}>
              <LayoutGrid aria-hidden />
              <p>Les premiers rayons seront visibles dès la publication de leurs produits.</p>
            </div>
          )}
        </div>
      ),
      nouveautes: (
        <div className={styles.collection}>
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="nouveautes-titre">Nouveautés</h2>
              <p className={styles.description}>Les derniers produits ajoutés à la boutique.</p>
            </div>
            <Link href="/nouveautes" className={styles.textLink}>Toutes les nouveautés <ArrowRight size={17} aria-hidden /></Link>
          </div>
          {catalog.latest.length ? (
            <Shelf label="Produits">
              {catalog.latest.map((product) => <li key={product.id}><ProductCard product={product} /></li>)}
            </Shelf>
          ) : (
            <div className={styles.empty}>
              <PackageSearch aria-hidden />
              <p>Notre catalogue est en préparation.</p>
            </div>
          )}
        </div>
      ),
      magasins: (
        <div className={styles.collection}>
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="magasins-titre">Les magasins</h2>
              <p className={styles.description}>Retrouvez nos sélections, offres et meilleures ventes en ligne.</p>
            </div>
          </div>
          <ul className={styles.stores}>
            {SHOPS.map(({ href, title, detail, image }) => (
              <li key={href}>
                <Link href={href} className={styles.storeCard}>
                  <span className={styles.storeImage}>
                    {image ? <Image src={image} alt="" fill sizes="(min-width:768px) 30vw, 100vw" /> : <Store size={64} aria-hidden />}
                  </span>
                  <span className={styles.storeText}>
                    <span><strong>{title}</strong><small>{detail}</small></span>
                    <ArrowRight size={19} aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ),
    }} />
  );
}
