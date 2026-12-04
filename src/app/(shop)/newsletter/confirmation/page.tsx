import type { Metadata } from "next";
import { db } from "@/lib/db";
import { Alert } from "@/components/ui/misc";
import { TokenActionForm } from "@/components/shop/token-action-form";
import { confirmNewsletterAction, unsubscribeNewsletterAction } from "@/actions/contactAction";

export const metadata: Metadata = { title: "Newsletter", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Ouvrir le lien ne modifie rien : la confirmation (ou l'ancienne désinscription) se fait par un bouton. */
export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string; desinscription?: string }> }) {
  const { t, desinscription } = await searchParams;
  const sub = t ? await db.newsletterSubscriber.findUnique({ where: { confirmToken: t }, select: { status: true, confirmTokenExpiresAt: true } }) : null;
  const expired = !!sub?.confirmTokenExpiresAt && sub.confirmTokenExpiresAt < new Date() && sub.status !== "confirmed";
  return (
    <div className="container-page mt-16 max-w-xl">
      {!sub || !t ? (
        <Alert tone="error" title="Lien invalide ou expiré">Vous pouvez vous inscrire à nouveau depuis le bas de chaque page.</Alert>
      ) : desinscription ? (
        <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
          <h1 className="mb-4 text-2xl font-extrabold">Se désinscrire de la newsletter</h1>
          <TokenActionForm action={unsubscribeNewsletterAction} token={t} submit="Confirmer la désinscription" variant="night" />
        </div>
      ) : sub.status === "confirmed" ? (
        <Alert tone="success" title="Inscription déjà confirmée">Merci ! Vous recevez la newsletter.</Alert>
      ) : expired ? (
        <Alert tone="error" title="Lien expiré">Ce lien n&apos;est valable que 48 heures. Inscrivez-vous à nouveau depuis le bas de page.</Alert>
      ) : (
        <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
          <h1 className="mb-2 text-2xl font-extrabold">Confirmez votre inscription</h1>
          <p className="mb-5 text-sm text-muted">Un clic pour recevoir nos nouveautés et promotions. Vous pourrez vous désinscrire à tout moment.</p>
          <TokenActionForm action={confirmNewsletterAction} token={t} submit="Je confirme mon inscription" />
        </div>
      )}
    </div>
  );
}
