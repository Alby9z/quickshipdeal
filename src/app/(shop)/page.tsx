import type { Metadata } from "next";
import { OG_IMAGE } from "@/modules/seo/og";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin, Truck, ShoppingBag } from "lucide-react";
import { Voyage, type Aisle, type Stop } from "@/components/flight/voyage";
import { rayonStops } from "@/components/flight/rayon-stops";
import { SKY } from "@/components/flight/palette";
import { siteUrl } from "@/lib/env";
import { homeRayons, homeSections, type ProductCardData } from "@/modules/catalog/repository";
import { ProductCard } from "@/components/shop/product-card";
import type { FlipStep } from "@/components/shop/flip-steps";
import { NewsletterForm } from "@/components/shop/newsletter-form";
import { ChristmasHomeBanner, Snowfall } from "@/components/seasonal/christmas";
import { getChristmas } from "@/modules/seasonal/service";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Boutique en ligne : maison et high-tech",
  description:
    "QuickShipDeals, boutique en ligne : maison, équipements du quotidien et high-tech. Paiement sécurisé, prix TTC affichés et suivi de livraison.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "QuickShipDeals",
    title: "QuickShipDeals – Votre boutique en ligne",
    description:
      "Découvrez notre sélection de produits pour la maison, le quotidien et le high-tech. Paiement sécurisé et suivi de livraison.",
    url: "/",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary",
    title: "QuickShipDeals – Votre boutique en ligne",
    description: "Produits du quotidien, maison et high-tech. Paiement sécurisé et suivi de livraison.",
    images: ["/logo.webp"],
  },
};

const TRUST_ITEMS = [
  {
    image: "security-shield.webp",
    title: "Paiement sécurisé",
    description: "Traité par Stripe, vos données bancaires restent chez Stripe",
    alt: "Illustration du paiement sécurisé",
  },
  {
    image: "delivery-truck.webp",
    title: "Livraison suivie",
    description: "Numéro de suivi transmis dès l'expédition",
    alt: "Illustration du camion de livraison QuickShipDeals",
  },
  {
    image: "return-14-days.webp",
    title: "Rétractation 14 jours",
    description: "Demande de retour directement en ligne",
    alt: "Illustration du droit de rétractation de 14 jours",
  },
  {
    image: "payment-card.webp",
    title: "Prix TTC affichés",
    description: "Frais de livraison indiqués avant paiement",
    alt: "Illustration des moyens de paiement et des prix",
  },
] as const;

const STEPS: FlipStep[] = [
  {
    title: "Vous commandez",
    text: "Paiement sécurisé, confirmation immédiate par e-mail.",
    details: ["Paiement par carte via Stripe", "Commande avec ou sans compte", "Confirmation immédiate par e-mail"],
    link: { href: "/faq", label: "Questions fréquentes" },
  },
  {
    title: "Nous préparons",
    text: "Votre commande est transmise à notre partenaire logistique.",
    details: ["Confiée à notre logisticien", "Délai précisé sur chaque fiche", "Prix TTC, sans frais cachés"],
    link: { href: "/livraison", label: "Délais et tarifs" },
  },
  {
    title: "Le colis part",
    text: "Vous recevez le transporteur et le numéro de suivi.",
    details: ["E-mail dès l'expédition", "Transporteur et numéro de suivi", "Frais indiqués avant paiement"],
    link: { href: "/suivi-commande", label: "Suivre une commande" },
  },
  {
    title: "Vous recevez",
    text: "Suivi en temps réel dans votre espace client.",
    details: ["Suivi dans votre espace client", "14 jours pour changer d'avis", "Demande de retour en ligne"],
    link: { href: "/retours", label: "Retours et rétractation" },
  },
];

const ROUTE_ICONS = ["payment-card.webp", "shop-bag.webp", "delivery-truck.webp", "return-14-days.webp"];

const FAQ = [
  [
    "Le paiement est-il sécurisé ?",
    "Oui. Le paiement est traité par Stripe, prestataire certifié PCI-DSS. Vos données de carte ne transitent jamais par nos serveurs.",
  ],
  [
    "Comment suivre ma commande ?",
    "Dès l'expédition, vous recevez un e-mail avec le transporteur et le numéro de suivi. Le suivi est aussi disponible dans votre espace client ou via la page Suivi de commande.",
  ],
  [
    "Puis-je retourner un produit ?",
    "Vous disposez de 14 jours après réception pour exercer votre droit de rétractation. La demande se fait en ligne depuis votre espace client.",
  ],
  [
    "Faut-il créer un compte pour commander ?",
    "Non, la commande sans compte est possible. Un compte permet de retrouver vos commandes, factures, adresses et favoris.",
  ],
];

export default async function HomePage() {
  const [s, rayons, christmas] = await Promise.all([homeSections(), homeRayons(), getChristmas()]);

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "QuickShipDeals",
    url: siteUrl(),
    description: "Boutique en ligne proposant des produits pour la maison, le quotidien et le high-tech.",
    inLanguage: "fr-FR",
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl()}/recherche?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  const hero = (
        <div className="flight-hero">
          {christmas.snow && <Snowfall />}
          <div className="flight-copy">
            <p className="air-kicker">
              <ShoppingBag size={15} aria-hidden /> {s.count ? "Boutique en ligne" : "Catalogue en préparation"}
            </p>
            <h1 id="home-title">
              La bonne <br />
              affaire <br />
              <em>prend son envol.</em>
            </h1>
            <p className="air-intro">
              {s.count
                ? "De la maison au high-tech, découvrez notre sélection du quotidien. Paiement sécurisé et livraison suivie."
                : "Notre catalogue est en préparation. Nous sélectionnons nos produits et partenaires logistiques. Inscrivez-vous à la newsletter pour être informé de l’ouverture."}
            </p>
            <div className="air-buttons">
              <Link href="/boutique" className="air-cta" data-fly="1">
                Entrer dans la boutique <ArrowRight size={20} aria-hidden />
              </Link>
              <Link href="/suivi-commande" className="air-follow">
                <Truck size={19} aria-hidden /> Suivre un colis
              </Link>
            </div>
          </div>
          <div className="flight-visual" aria-hidden>
            <svg className="air-path" viewBox="0 0 760 590" fill="none">
              <path
                d="M804 70C579 24 390 121 505 186C615 248 771 302 646 395C542 472 77 553 103 401C111 352 217 362 250 408C317 501 100 579 -33 522"
                stroke="white"
                strokeWidth="2"
                strokeDasharray="8 10"
                strokeLinecap="round"
              />
              <circle cx="640" cy="399" r="13" fill="#ffffff5c" />
              <circle cx="640" cy="399" r="6" fill="#fff" />
            </svg>
            <MapPin className="air-pin" size={38} fill="#ff7715" stroke="white" strokeWidth={1.6} />
            <div className="flight-drone" />
          </div>
        </div>
  );
  const stops: (Stop | Aisle)[] = [{ label: "Accueil", tone: SKY, content: hero }, ...rayonStops(rayons)];
  function products(title: string, href: string, items: ProductCardData[]) {
    if (!items.length) return;
    stops.push({
      title,
      tone: SKY,
      cards: items.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />),
      link: (
        <Link href={href} className="aisle-all">
          Tout voir <ArrowRight size={17} aria-hidden />
        </Link>
      ),
    });
  }
  products("Promotions", "/promotions", s.onSale);
  products("Nouveautés", "/nouveautes", s.latest);
  products("Meilleures ventes", "/meilleures-ventes", s.popular);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <Voyage stops={stops} sky />

      <div className="ground flight">
        {christmas.active && (
          <div className="ground-row">
            <ChristmasHomeBanner snow={christmas.snow} />
          </div>
        )}
        <section className="ground-row" aria-labelledby="livraison-titre">
          <Title id="livraison-titre" title="Du clic à votre porte" href="/suivi-commande" action="Suivre un colis" />
          <ol className="route">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <Image src={`/icons/${ROUTE_ICONS[i]}`} alt="" width={120} height={120} />
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <Link href={s.link.href}>{s.link.label}</Link>
              </li>
            ))}
          </ol>
        </section>
        <section className="ground-row ground-split" aria-labelledby="faq-titre">
          <div>
            <h2 id="faq-titre">Avant de commander</h2>
            <ul className="promises">
              {TRUST_ITEMS.map((x) => (
                <li key={x.title}>
                  <b>{x.title}</b>
                  <span>{x.description}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="air-faq">
            {FAQ.map(([q, a]) => (
              <details name="question" key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
            <p className="air-note">
              <Link href="/faq">Toute la FAQ</Link> ou <Link href="/contact">contactez-nous</Link>
            </p>
          </div>
        </section>
        <section className="ground-row">
          <div className="air-mail">
            <h2>Ne manquez aucune offre</h2>
            <p>Nouveautés et promotions, uniquement si vous le souhaitez. Double confirmation, désinscription en un clic.</p>
            <NewsletterForm dark source="accueil" />
          </div>
        </section>
      </div>
    </>
  );
}

function Title({ id, title, href, action }: { id?: string; title: string; href: string; action: string }) {
  return (
    <div className="flight-title">
      <h2 id={id}>{title}</h2>
      <Link href={href}>
        {action} <ArrowRight size={17} aria-hidden />
      </Link>
    </div>
  );
}
