
import Link from "next/link";
import Image from "next/image";
import { getSetting } from "@/modules/settings/service";
import { Logo } from "./logo";
import { NewsletterForm } from "@/components/shop/newsletter-form";
import { CookieSettingsLink } from "./cookie-consent";
import { getAcceptedPaymentMethods } from "@/modules/payments/accepted-methods";
import { paymentMethodsLabel } from "@/modules/payments/label";
import { SpinIcon } from "@/components/shop/spin-icon";

const TRUST_ITEMS = [
  {
    image: "security-shield.webp",
    title: "Paiement sécurisé",
    description: "Transactions chiffrées via Stripe",
    alt: "Illustration du paiement sécurisé",
  },
  {
    image: "payment-card.webp",
    title: "Moyens de paiement",
    description: "Selon votre appareil",
    alt: "Illustration des moyens de paiement",
  },
  {
    image: "delivery-truck.webp",
    title: "Suivi de livraison",
    description: "Numéro de suivi dès l'expédition",
    alt: "Illustration du camion de livraison QuickShipDeals",
  },
  {
    image: "return-14-days.webp",
    title: "14 jours pour changer d'avis",
    description: "Droit de rétractation",
    alt: "Illustration du droit de rétractation de 14 jours",
  },
] as const;

const COLS = [
  {
    title: "Boutique",
    links: [
      ["/boutique", "Tous les produits"],
      ["/catalogue", "Catalogue complet"],
      ["/categories", "Catégories"],
      ["/nouveautes", "Nouveautés"],
      ["/meilleures-ventes", "Meilleures ventes"],
      ["/selection", "Notre sélection"],
      ["/promotions", "Promotions"],
    ],
  },
  {
    title: "Aide",
    links: [
      ["/suivi-commande", "Suivi de commande"],
      ["/livraison", "Livraison"],
      ["/retours", "Retours et remboursements"],
      ["/faq", "FAQ"],
      ["/contact", "Contact"],
    ],
  },
  {
    title: "Informations",
    links: [
      ["/a-propos", "À propos"],
      ["/blog", "Blog"],
      ["/mentions-legales", "Mentions légales"],
      ["/cgv", "CGV"],
      ["/confidentialite", "Confidentialité"],
      ["/cookies", "Cookies"],
    ],
  },
] as const;

export async function Footer() {
  const [b, paymentMethods] = await Promise.all([getSetting("business"), getAcceptedPaymentMethods()]);
  // Uniquement les moyens réellement actifs dans Stripe (pas de promesse Google Pay s'il est désactivé).
  const trustItems = TRUST_ITEMS.map((item) =>
    item.image === "payment-card.webp" ? { ...item, title: paymentMethodsLabel(paymentMethods) } : item,
  );

  return (
    <footer
      className="mt-24 bg-night-950 text-white/75"
      aria-label="Pied de page QuickShipDeals"
    >
      <div className="route-line h-1" aria-hidden="true" />

      <section
        className="border-b border-white/10"
        aria-label="Nos engagements et services"
      >
        <div className="container-page grid grid-cols-1 gap-6 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {trustItems.map((item, i) => (
            <div key={item.title} className="flex items-start gap-3">
              <SpinIcon delay={i * 150} className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/5">
                <Image
                  src={`/icons/${item.image}`}
                  alt={item.alt}
                  width={40}
                  height={40}
                  className="size-10 object-contain"
                />
              </SpinIcon>

              <div>
                <p className="text-sm font-semibold text-white">
                  {item.title}
                </p>
                <p className="text-xs text-white/60">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="container-page grid grid-cols-1 gap-10 py-14 lg:grid-cols-[1.4fr_1fr_1fr_1fr] [&>*]:min-w-0">
        <div>
          <Logo dark />

          <p className="mt-4 max-w-sm text-sm">
            Boutique en ligne de vente à distance sur catalogue général.
            Découvrez notre sélection de produits pour la maison, le quotidien
            et le high-tech.
          </p>

          <div className="mt-6 max-w-sm">
            <NewsletterForm dark />
          </div>
        </div>

        {COLS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">
              {column.title}
            </h2>

            <ul className="space-y-2.5 text-sm">
              {column.links.map(([href, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="transition-colors hover:text-orange-500"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {b.tradeName}
            {b.legalName ? ` — ${b.legalName}` : ""}
            {b.siret ? ` — SIRET ${b.siret}` : ""}
          </p>

          <div className="flex gap-4">
            <CookieSettingsLink />
            <Link
              href="/mentions-legales"
              className="transition-colors hover:text-white"
            >
              Mentions légales
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
