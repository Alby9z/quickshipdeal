import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { MailCheck, ShieldCheck, Tag, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui/misc";
import { NewsletterForm } from "@/components/shop/newsletter-form";
import { getSetting } from "@/modules/settings/service";

export const metadata: Metadata = pageMetadata({
  title: "Newsletter : nouveautés et promotions",
  description: "Inscrivez-vous à la newsletter QuickShipDeals pour recevoir nouveautés, promotions et idées cadeaux par e-mail. Désinscription en un clic, à tout moment.",
  path: "/newsletter",
});

export default async function Page() {
  const business = await getSetting("business");
  return (
    <>
      <PageHeader eyebrow="Newsletter" title="Les bons plans, directement par e-mail" description="Nouveautés, promotions réelles et sélections de l'équipe. Pas plus d'un envoi par semaine." />
      <div className="container-page mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2 [&>*]:min-w-0">
        <section className="rounded-3xl bg-night-900 p-6 text-white sm:p-10">
          <h2 className="text-2xl font-extrabold text-white">Inscription</h2>
          <p className="mb-6 mt-2 text-white/70">Vous recevrez un e-mail pour confirmer votre adresse : sans confirmation, aucun envoi.</p>
          <NewsletterForm dark source="page" compact />
          <ul className="mt-8 grid gap-3 text-sm text-white/80 sm:grid-cols-2">
            <li className="flex gap-2"><Sparkles className="size-4 shrink-0 text-orange-500" aria-hidden /> Les nouveautés publiées</li>
            <li className="flex gap-2"><Tag className="size-4 shrink-0 text-orange-500" aria-hidden /> Les promotions en cours</li>
            <li className="flex gap-2"><MailCheck className="size-4 shrink-0 text-orange-500" aria-hidden /> Préférences modifiables</li>
            <li className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-orange-500" aria-hidden /> Désinscription en un clic</li>
          </ul>
        </section>
        <section className="prose-qsd rounded-3xl border border-line bg-white p-6 sm:p-10">
          <h2 className="!mt-0">Vos données et vos droits</h2>
          <p><strong>Responsable du traitement :</strong> {business.legalName || business.tradeName}{business.contactAddress ? `, ${business.contactAddress}` : ""}.</p>
          <p><strong>Finalité :</strong> vous envoyer la newsletter commerciale de QuickShipDeals (nouveautés, promotions, sélections).</p>
          <p><strong>Base légale :</strong> votre consentement (article 6.1.a du RGPD), recueilli par une case non pré-cochée puis confirmé par e-mail (double opt-in). La preuve de ce consentement (date, origine, libellé accepté) est conservée.</p>
          <p><strong>Données :</strong> votre adresse e-mail et vos préférences. Elles ne sont ni vendues ni cédées. Le prestataire d&apos;envoi agit comme sous-traitant.</p>
          <p><strong>Durée :</strong> jusqu&apos;à votre désinscription. Une inscription non confirmée est sans effet ; sans interaction pendant 3 ans, l&apos;adresse est supprimée.</p>
          <p><strong>Vos droits :</strong> chaque e-mail contient un lien de désinscription en un clic et un lien de gestion des préférences. Vous pouvez aussi exercer vos droits d&apos;accès, de rectification et d&apos;effacement via la page Contact{business.email ? ` ou à ${business.email}` : ""}, et saisir la CNIL.</p>
        </section>
      </div>
    </>
  );
}
