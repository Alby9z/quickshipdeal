import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { formatEuros } from "@/lib/money";
import { getSetting } from "@/modules/settings/service";
import { parseContactCategory } from "@/modules/support/categories";
import { PageHeader } from "@/components/ui/misc";
import { ContactForm } from "@/components/shop/contact-form";
import { ArrowRight, Building2, CircleHelp, Mail, MapPin, Package, Phone, RotateCcw, Truck, UserRound } from "lucide-react";

export const metadata: Metadata = {
  title: "Contact et service client",
  description: "Contactez le service client QuickShipDeals : suivi de commande, livraison, retours, produits, paiement ou données personnelles.",
  alternates: { canonical: "/contact" },
};

const SHORTCUTS = [
  { href: "/suivi-commande", icon: Package, title: "Suivre ma commande", text: "Avec votre numéro de commande et votre e-mail, sans compte." },
  { href: "/retours", icon: RotateCcw, title: "Retour ou rétractation", text: "Les étapes pour renvoyer un article et être remboursé." },
  { href: "/livraison", icon: Truck, title: "Livraison", text: "Frais, délais et zones de livraison appliqués." },
  { href: "/faq", icon: CircleHelp, title: "Questions fréquentes", text: "Les réponses aux questions les plus courantes." },
  { href: "/compte/support", icon: UserRound, title: "Mes demandes", text: "Suivez vos échanges avec le service client depuis votre compte." },
] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ motif?: string }> }) {
  const [sp, b, store, rates] = await Promise.all([
    searchParams,
    getSetting("business"),
    getSetting("store"),
    db.shippingRate.findMany({ where: { isActive: true }, orderBy: [{ position: "asc" }, { priceCents: "asc" }] }),
  ]);
  const address = b.contactAddress || b.registeredAddress;
  const legalName = b.legalName || b.tradeName;
  const rate = rates[0];

  return (
    <>
      <PageHeader eyebrow="Service client" title="Comment pouvons-nous vous aider ?" description="Commande, livraison, retour, produit ou données personnelles : trouvez la réponse en un clic ou écrivez-nous. Chaque demande reçoit une référence de suivi." />

      <section className="container-page mt-10" aria-labelledby="contact-shortcuts">
        <h2 id="contact-shortcuts" className="text-sm font-semibold uppercase tracking-[0.15em] text-muted">Avant de nous écrire</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SHORTCUTS.map(({ href, icon: Icon, title, text }) => (
            <li key={href}>
              <Link href={href} className="group flex h-full flex-col rounded-2xl border border-line bg-white p-4 transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md">
                <span className="grid size-10 place-items-center rounded-xl bg-orange-100 text-orange-600"><Icon className="size-5" aria-hidden /></span>
                <span className="mt-3 flex items-center gap-1 font-semibold text-night-900">{title}<ArrowRight className="size-4 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden /></span>
                <span className="mt-1 text-xs text-muted">{text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="container-page mt-10 grid gap-8 lg:grid-cols-[1fr_340px]">
        <ContactForm defaultCategory={parseContactCategory(sp.motif)} />

        <aside className="space-y-4 text-sm">
          <div className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="font-bold text-night-900">Nos coordonnées</h2>
            <div className="mt-4 space-y-4">
              {b.email && (
                <p className="flex gap-3"><Mail className="size-5 shrink-0 text-orange-500" aria-hidden /><span><span className="block text-xs text-muted">E-mail</span><a href={`mailto:${b.email}`} className="font-medium hover:underline">{b.email}</a></span></p>
              )}
              {b.phone && (
                <p className="flex gap-3"><Phone className="size-5 shrink-0 text-orange-500" aria-hidden /><span><span className="block text-xs text-muted">Téléphone</span><a href={`tel:${b.phone.replace(/\s/g, "")}`} className="font-medium hover:underline">{b.phone}</a></span></p>
              )}
              {address && (
                <p className="flex gap-3"><MapPin className="size-5 shrink-0 text-orange-500" aria-hidden /><span><span className="block text-xs text-muted">Adresse postale</span>{address}</span></p>
              )}
            </div>
            {b.returnAddress && b.returnAddress !== address && (
              <p className="mt-4 border-t border-line pt-4 text-xs text-muted">N&apos;envoyez pas de colis à cette adresse sans notre accord : l&apos;adresse de retour vous est communiquée avec l&apos;acceptation du retour.</p>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-white p-6">
            <h2 className="font-bold text-night-900">Bon à savoir</h2>
            <ul className="mt-3 space-y-3 text-night-900/80">
              {rate && (
                <li className="flex gap-3"><Truck className="size-5 shrink-0 text-electric-500" aria-hidden /><span>Livraison en France : {formatEuros(rate.priceCents)}{rate.freeAboveCents != null ? `, offerte dès ${formatEuros(rate.freeAboveCents)}` : ""}.{" "}<Link href="/livraison" className="underline">Détails</Link></span></li>
              )}
              <li className="flex gap-3"><RotateCcw className="size-5 shrink-0 text-electric-500" aria-hidden /><span>{store.returnWindowDays} jours après réception pour exercer votre droit de rétractation.{" "}<Link href="/politique-de-retour" className="underline">Politique de retour</Link></span></li>
              <li className="flex gap-3"><Package className="size-5 shrink-0 text-electric-500" aria-hidden /><span>Votre numéro de commande (format QSD-…) figure dans l&apos;e-mail de confirmation.</span></li>
            </ul>
          </div>

          {legalName && (
            <div className="rounded-2xl border border-line bg-white p-6">
              <p className="flex gap-3"><Building2 className="size-5 shrink-0 text-muted" aria-hidden /><span><span className="font-semibold text-night-900">{legalName}</span>{b.siren && <span className="block text-xs text-muted">SIREN {b.siren}</span>}<Link href="/mentions-legales" className="mt-1 block text-xs underline">Mentions légales</Link></span></p>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
