import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/misc";
import { TokenActionForm } from "@/components/shop/token-action-form";
import { unsubscribeNewsletterAction } from "@/actions/public";
import { findByPreferenceToken } from "@/modules/newsletter/subscribers";

export const metadata: Metadata = { title: "Désinscription", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string; c?: string }> }) {
  const { t, c } = await searchParams;
  const sub = t ? await findByPreferenceToken(t) : null;
  return (
    <div className="container-page mt-16 max-w-xl">
      {!sub || !t ? (
        <Alert tone="error" title="Lien invalide">Ce lien de désinscription n&apos;est pas reconnu.</Alert>
      ) : sub.status === "unsubscribed" ? (
        <Alert tone="success" title="Vous êtes désinscrit(e)">Vous ne recevez plus la newsletter.</Alert>
      ) : (
        <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
          <h1 className="mb-2 text-2xl font-extrabold">Se désinscrire</h1>
          <p className="mb-5 text-sm text-muted">Vous ne recevrez plus aucun e-mail commercial. Vous pouvez aussi <Link href={`/newsletter/preferences?t=${encodeURIComponent(t)}`} className="font-semibold text-electric-500 hover:underline">choisir seulement certains thèmes</Link>.</p>
          <TokenActionForm action={unsubscribeNewsletterAction} token={t} submit="Me désinscrire" variant="night">{c ? <input type="hidden" name="c" value={c.slice(0, 40)} /> : null}</TokenActionForm>
        </div>
      )}
    </div>
  );
}
