
import type { Metadata } from "next";
import { OG_IMAGE } from "@/modules/seo/og";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { siteUrl } from "@/lib/env";
import { homeSections } from "@/modules/catalog/repository";
import { ProductGrid } from "@/components/shop/product-card";
import { FlipSteps, type FlipStep } from "@/components/shop/flip-steps";
import { NewsletterForm } from "@/components/shop/newsletter-form";
import { PromoShowcase } from "@/components/shop/promo-showcase";
import { ChristmasHomeBanner } from "@/components/seasonal/christmas";
import { getChristmas } from "@/modules/seasonal/service";
import { Storefront } from "@/components/shop/storefront/storefront";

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
    description:
      "Produits du quotidien, maison et high-tech. Paiement sécurisé et suivi de livraison.",
    images: ["/logo.webp"],
  },
};

function Section({
  id,
  title,
  eyebrow,
  href,
  children,
}: {
  id?: string;
  title: string;
  eyebrow: string;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="container-page mt-20 scroll-mt-42">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
            {eyebrow}
          </p>
          <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">
            {title}
          </h2>
        </div>

        {href && (
          <Link
            href={href}
            className="flex shrink-0 items-center gap-1 text-sm font-semibold text-electric-500 hover:underline"
          >
            Tout voir
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>

      {children}
    </section>
  );
}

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
  const [s, christmas] = await Promise.all([homeSections(), getChristmas()]);

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "QuickShipDeals",
    url: siteUrl(),
    description:
      "Boutique en ligne proposant des produits pour la maison, le quotidien et le high-tech.",
    inLanguage: "fr-FR",
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl()}/recherche?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <Storefront catalog={s} snow={christmas.snow} />

      {christmas.active && <ChristmasHomeBanner snow={christmas.snow} />}
      <PromoShowcase products={s.onSale} />
      {s.popular.length > 0 && (
        <Section eyebrow="Les plus commandés" title="Produits populaires" href="/meilleures-ventes">
          <ProductGrid products={s.popular} />
        </Section>
      )}

      <Section id="services" eyebrow="Comment ça marche" title="Livraison et suivi">
        <FlipSteps steps={STEPS} />

        <p className="mt-4 text-sm text-muted">
          Les délais estimés sont indiqués sur chaque fiche produit.{" "}
          <Link
            href="/livraison"
            className="font-semibold text-electric-500 hover:underline"
          >
            Notre politique de livraison
          </Link>
        </p>
      </Section>

      <Section eyebrow="Questions fréquentes" title="FAQ" href="/faq">
        <div className="grid gap-3 md:grid-cols-2">
          {FAQ.map(([q, a]) => (
            <details
              key={q}
              className="group rounded-2xl border border-line bg-white p-5 open:shadow-card transition-colors duration-200 hover:border-[#F28A35]"
            >
              <summary className="cursor-pointer list-none font-semibold text-night-900 marker:hidden">
                {q}
              </summary>
              <p className="mt-2 text-sm text-muted">{a}</p>
            </details>
          ))}
        </div>
      </Section>

      <section className="container-page mt-20">
        <div className="relative overflow-hidden rounded-3xl bg-night-900 p-6 text-white sm:p-12">
          <div className="bg-grid absolute inset-0" aria-hidden />

          <div className="relative grid grid-cols-1 items-center gap-8 md:grid-cols-2 [&>*]:min-w-0">
            <div>
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                Ne manquez aucune offre
              </h2>
              <p className="mt-2 text-white/70">
                Nouveautés et promotions, uniquement si vous le souhaitez.
                Double confirmation, désinscription en un clic.
              </p>
            </div>

            <NewsletterForm dark source="accueil" />
          </div>
        </div>
      </section>
    </>
  );
}
