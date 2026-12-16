import type { Metadata } from "next";
import { Alert } from "@/components/ui/misc";
import { TEST_TOKEN } from "@/modules/newsletter/campaigns";
import { TokenActionForm } from "@/components/shop/token-action-form";
import { newsletterPreferencesAction } from "@/actions/public";
import { TOPICS, findByPreferenceToken, parsePreferences } from "@/modules/newsletter/subscribers";
import { getNavCategories } from "@/modules/catalog/repository";

export const metadata: Metadata = { title: "Préférences newsletter", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const [sub, universes] = await Promise.all([t ? findByPreferenceToken(t) : null, getNavCategories()]);
  if (t === TEST_TOKEN) return <div className="container-page mt-16 max-w-xl"><Alert tone="info" title="Lien d'exemple (e-mail de test)">Dans un envoi réel, ce lien ouvre les préférences personnelles de l&apos;abonné (thèmes, univers, fréquence).</Alert></div>;
  if (!sub || !t) return <div className="container-page mt-16 max-w-xl"><Alert tone="error" title="Lien invalide">Ce lien de préférences n&apos;est pas reconnu.</Alert></div>;
  const prefs = parsePreferences(sub.preferences);
  return (
    <div className="container-page mt-16 max-w-2xl">
      <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
        <h1 className="mb-1 text-2xl font-extrabold">Mes préférences newsletter</h1>
        <p className="mb-6 text-sm text-muted">{sub.email}{sub.status === "unsubscribed" ? " · actuellement désinscrit(e) : enregistrer des thèmes ne vous réinscrit pas." : ""}</p>
        <TokenActionForm action={newsletterPreferencesAction} token={t} submit="Enregistrer mes préférences">
          <fieldset><legend className="mb-2 font-semibold">Thèmes (aucun = désinscription)</legend>
            {Object.entries(TOPICS).map(([k, label]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" name="topics" value={k} defaultChecked={prefs.topics.includes(k as keyof typeof TOPICS)} className="accent-orange-500" /> {label}</label>)}
          </fieldset>
          <fieldset><legend className="mb-2 font-semibold">Univers qui m&apos;intéressent (aucun = tous)</legend>
            <div className="grid gap-1 sm:grid-cols-2">{universes.map((u) => <label key={u.slug} className="flex items-center gap-2 text-sm"><input type="checkbox" name="categories" value={u.slug} defaultChecked={prefs.categories.includes(u.slug)} className="accent-orange-500" /> {u.name}</label>)}</div>
          </fieldset>
          <fieldset><legend className="mb-2 font-semibold">Fréquence maximale</legend>
            <label className="mr-4 text-sm"><input type="radio" name="frequency" value="hebdomadaire" defaultChecked={prefs.frequency === "hebdomadaire"} className="accent-orange-500" /> Hebdomadaire</label>
            <label className="text-sm"><input type="radio" name="frequency" value="mensuelle" defaultChecked={prefs.frequency === "mensuelle"} className="accent-orange-500" /> Mensuelle</label>
          </fieldset>
        </TokenActionForm>
      </div>
    </div>
  );
}
