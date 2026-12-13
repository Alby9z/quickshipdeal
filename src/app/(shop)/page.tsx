
import type { Metadata } from "next";
import { OG_IMAGE } from "@/modules/seo/og";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  PackageSearch,
  Layers,
} from "lucide-react";

import { siteUrl } from "@/lib/env";
import { homeSections } from "@/modules/catalog/repository";
import { ProductGrid } from "@/components/shop/product-card";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shop/motion";
import { NewsletterForm } from "@/components/shop/newsletter-form";
import { PromoShowcase } from "@/components/shop/promo-showcase";
import { EmptyState } from "@/components/ui/misc";
import { ChristmasHomeBanner, Snowfall } from "@/components/seasonal/christmas";
import { getChristmas } from "@/modules/seasonal/service";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Boutique en ligne | Maison, quotidien et high-tech",
  description:
    "Découvrez QuickShipDeals, votre boutique en ligne : produits pour la maison, équipements du quotidien et high-tech. Paiement sécurisé, prix TTC affichés et suivi de livraison.",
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
  title,
  eyebrow,
  href,
  children,
}: {
  title: string;
  eyebrow: string;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="container-page mt-20">
      <Reveal>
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
      </Reveal>

      {children}
    </section>
  );
}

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
  const empty = s.count === 0;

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

      <section
        className="relative overflow-hidden bg-night-900 text-white"
        aria-labelledby="home-title"
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <Image
            src="/images/hero-background.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
        </div>

        <div
          className="pointer-events-none absolute inset-0 bg-night-900/45"
          aria-hidden="true"
        />

        <div className="bg-grid absolute inset-0" aria-hidden />
        {christmas.snow && <Snowfall />}
        <div
          className="absolute -left-40 top-10 size-[28rem] rounded-full bg-electric-500/25 blur-3xl"
          aria-hidden
        />
        <div
          className="absolute -right-20 bottom-0 size-80 rounded-full bg-orange-500/20 blur-3xl"
          aria-hidden
        />

        <div className="container-page relative grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-24">
          <Reveal>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
              <Image
                src="/icons/shop-bag.webp"
                alt="Sac de shopping QuickShipDeals"
                width={22}
                height={22}
                className="size-[22px] object-contain"
              />
              Boutique en ligne · Livraison suivie
            </p>

            <h1
              id="home-title"
              className="mt-5 text-4xl font-extrabold leading-[1.05] text-white sm:text-5xl lg:text-6xl"
            >
              Les bonnes affaires,
              <br />
              <span className="bg-gradient-to-r from-orange-500 to-[#ffb37a] bg-clip-text text-transparent">
                expédiées vite.
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-lg text-white/75">
              QuickShipDeals sélectionne des produits du quotidien, de la
              maison au high-tech, avec un paiement sécurisé et un suivi de
              colis de bout en bout.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/boutique">
                  Découvrir la boutique
                  <ArrowRight aria-hidden />
                </Link>
              </Button>

              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/20 bg-white/5 text-white hover:bg-white/10"
              >
                <Link href="/suivi-commande">Suivre une commande</Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <Image
              src="/images/hero-quickshipdeals.gif"
              alt="QuickShipDeals : boutique en ligne, produits, paiement sécurisé et livraison"
              width={508}
              height={336}
              priority
              unoptimized
              className="h-auto w-full object-contain"
            />
          </Reveal>
        </div>

        <div className="route-line h-1" aria-hidden />
      </section>

      <section
        className="container-page -mt-px"
        aria-label="Nos engagements et services"
      >
        <ul className="grid gap-px overflow-hidden rounded-b-2xl border border-t-0 border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_ITEMS.map((item) => (
            <li
              key={item.title}
              className="flex items-start gap-3 bg-white p-5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-100">
                <Image
                  src={`/icons/${item.image}`}
                  alt={item.alt}
                  width={40}
                  height={40}
                  className="size-10 object-contain"
                />
              </span>

              <div>
                <p className="text-sm font-bold text-night-900">
                  {item.title}
                </p>
                <p className="text-xs text-muted">{item.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {christmas.active && <ChristmasHomeBanner snow={christmas.snow} />}

      {s.categories.length > 0 && (
        <Section eyebrow="Explorer" title="Catégories" href="/categories">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {s.categories.map((c) => (
              <Link
                key={c.id}
                href={`/categorie/${c.slug}`}
                className="group relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-white to-surface p-5 transition hover:-translate-y-0.5 hover:shadow-lift"
              >
                <Layers
                  className="mb-6 size-6 text-electric-500"
                  aria-hidden
                />
                <p className="font-bold text-night-900 group-hover:text-electric-500">
                  {c.name}
                </p>
                <p className="text-xs text-muted">
                  {c._count.primaryProducts} produit
                  {c._count.primaryProducts > 1 ? "s" : ""}
                </p>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {!empty && <PromoShowcase products={s.onSale} />}

      {empty ? (
        <section className="container-page mt-20">
          <EmptyState
            icon={<PackageSearch className="size-7" aria-hidden />}
            title="Notre catalogue est en préparation"
          >
            Nous sélectionnons actuellement nos premiers produits et nos
            partenaires logistiques. Inscrivez-vous à la newsletter pour être
            informé(e) de l&apos;ouverture.
          </EmptyState>
        </section>
      ) : (
        <>
          {s.latest.length > 0 && (
            <Section
              eyebrow="Fraîchement arrivés"
              title="Nouveautés"
              href="/nouveautes"
            >
              <ProductGrid products={s.latest} />
            </Section>
          )}

          {s.popular.length > 0 && (
            <Section
              eyebrow="Les plus commandés"
              title="Produits populaires"
              href="/meilleures-ventes"
            >
              <ProductGrid products={s.popular} />
            </Section>
          )}
        </>
      )}

      <Section eyebrow="Comment ça marche" title="Livraison et suivi">
        <ol className="grid gap-4 md:grid-cols-4">
          {[
            [
              "Vous commandez",
              "Paiement sécurisé, confirmation immédiate par e-mail.",
            ],
            [
              "Nous préparons",
              "Votre commande est transmise à notre partenaire logistique.",
            ],
            [
              "Le colis part",
              "Vous recevez le transporteur et le numéro de suivi.",
            ],
            [
              "Vous recevez",
              "Suivi en temps réel dans votre espace client.",
            ],
          ].map(([t, d], i) => (
            <li
              key={t}
              className="relative rounded-2xl border border-[#1B2948] bg-[#080F25] p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              <span className="inline-block font-display text-4xl font-extrabold text-[#FF7900] [text-shadow:1px_2px_0px_#C85B00,2px_4px_6px_rgba(255,121,0,0.25)] transition-transform duration-300 hover:-translate-y-1">
                0{i + 1}
              </span>
              <p className="mt-2 font-bold text-white">{t}</p>
              <p className="mt-1 text-sm text-white/75">{d}</p>
            </li>
          ))}
        </ol>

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
