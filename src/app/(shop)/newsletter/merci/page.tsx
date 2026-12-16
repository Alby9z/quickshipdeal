import type { Metadata } from "next";
import Link from "next/link";
import { CONFIRM_TTL_HOURS } from "@/modules/newsletter/subscribers";

export const metadata: Metadata = { title: "Inscription à la newsletter", robots: { index: false } };

/** Page affichée après l'envoi du formulaire : le message est le même que l'adresse soit connue ou non. */
export default function Page() {
  return (
    <div className="container-page mt-16 max-w-xl">
      <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-orange-500">Newsletter</p>
        <h1 className="mb-3 text-2xl font-extrabold">Plus qu&apos;une étape : confirmez votre adresse</h1>
        <p className="mb-3 text-sm text-muted">Si cette adresse n&apos;est pas déjà inscrite, nous venons de lui envoyer un e-mail de confirmation. Cliquez sur « Je confirme mon inscription » dans cet e-mail : sans cette confirmation, vous ne recevrez aucune newsletter.</p>
        <ul className="mb-5 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>Le lien est valable {CONFIRM_TTL_HOURS} heures.</li>
          <li>Rien reçu après quelques minutes ? Regardez dans les courriers indésirables ou l&apos;onglet Promotions.</li>
          <li>Vous pourrez vous désinscrire ou choisir vos thèmes à tout moment, depuis chaque e-mail.</li>
        </ul>
        <div className="flex flex-wrap gap-3 text-sm font-semibold">
          <Link href="/nouveautes" className="text-electric-500 hover:underline">Voir les nouveautés</Link>
          <Link href="/newsletter" className="text-electric-500 hover:underline">Comment nous utilisons votre adresse</Link>
        </div>
      </div>
    </div>
  );
}
