import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Panel, Stat } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { toParisLocal } from "@/lib/paris-time";
import { CAMPAIGN_KINDS, CAMPAIGN_STATUS } from "@/modules/newsletter/selection";
import { campaignRecipients, previewCampaign, sendingStatus } from "@/modules/newsletter/campaigns";
import { approveCampaignAction, cancelCampaignAction, refreshCampaignAction, scheduleCampaignAction, sendCampaignAction, updateCampaignAction } from "@/actions/admin-newsletter";

export const metadata = { title: "Campagne newsletter" };
export const dynamic = "force-dynamic";

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("promotion:write");
  const { id } = await params;
  const pv = await previewCampaign(id).catch(() => null);
  if (!pv) notFound();
  const c = pv.campaign;
  const [sending, recipients] = await Promise.all([sendingStatus(), campaignRecipients(c)]);
  const st = CAMPAIGN_STATUS[c.status as keyof typeof CAMPAIGN_STATUS] ?? CAMPAIGN_STATUS.draft;
  const editable = ["draft", "scheduled", "approved"].includes(c.status);
  return (
    <>
      <AdminTitle title={c.title} description={<>{CAMPAIGN_KINDS[c.kind as keyof typeof CAMPAIGN_KINDS] ?? c.kind} · <Badge tone={st.tone}>{st.label}</Badge>{c.approvedAt ? ` · approuvée le ${formatDate(c.approvedAt, true)}` : ""}</>} actions={<Link href="/admin/newsletter/campagnes" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold">Toutes les campagnes</Link>} />
      {pv.removed > 0 && <Alert tone="warning">{pv.removed} produit(s) retiré(s) de l&apos;aperçu : dépubliés, supprimés ou épuisés depuis la préparation.</Alert>}
      <div className="my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Destinataires éligibles" value={recipients.length} hint="Confirmés, thème accepté" />
        <Stat label="Envoyés" value={c.delivered ?? "—"} />
        <Stat label="Ouvertures" value={c.opens ?? "—"} hint="Après branchement Resend" />
        <Stat label="Clics" value={c.clicks ?? "—"} hint="Après branchement Resend" />
        <Stat label="Désinscriptions" value={c.unsubscribes ?? "—"} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_620px]">
        <div className="space-y-6">
          {editable && (
            <Panel title="Contenu et produits">
              <AdminForm action={updateCampaignAction} submit="Enregistrer">
                <input type="hidden" name="id" value={c.id} />
                <Field label="Objet"><Input name="subject" defaultValue={c.subject} required maxLength={120} /></Field>
                <Field label="Pré-en-tête"><Input name="preheader" defaultValue={c.preheader ?? ""} maxLength={140} /></Field>
                <Field label="Introduction"><Textarea name="intro" defaultValue={c.intro ?? ""} className="min-h-20" maxLength={600} /></Field>
                <fieldset><legend className="mb-1 text-sm font-medium">Produits (décochez pour retirer)</legend>
                  <div className="space-y-1">{pv.products.map((p) => <Checkbox key={p.id} name="productIds" value={p.id} defaultChecked label={<span>{p.name} · <strong>{formatEuros(p.price.unitCents)}</strong>{p.price.compareAtCents ? <span className="text-muted line-through"> {formatEuros(p.price.compareAtCents)}</span> : null}</span>} />)}</div>
                </fieldset>
              </AdminForm>
              <AdminForm action={refreshCampaignAction} submit="Recalculer la sélection depuis le catalogue" variant="outline" className="mt-3"><input type="hidden" name="id" value={c.id} /></AdminForm>
            </Panel>
          )}
          {editable && (
            <Panel title="Programmer">
              <AdminForm action={scheduleCampaignAction} submit="Enregistrer la date" inline>
                <input type="hidden" name="id" value={c.id} />
                <Field label="Date d'envoi (heure de Paris), vide = sans date"><Input name="scheduledAt" type="datetime-local" defaultValue={toParisLocal(c.scheduledAt)} /></Field>
              </AdminForm>
              <p className="mt-2 text-xs text-muted">Une campagne programmée ne part qu&apos;une fois approuvée ET l&apos;envoi activé.</p>
            </Panel>
          )}
          {editable && (
            <Panel title="Validation et envoi">
              <div className="flex flex-wrap gap-2">
                {c.status !== "approved" && <AdminForm action={approveCampaignAction} submit="Approuver après relecture" inline><input type="hidden" name="id" value={c.id} /></AdminForm>}
                <AdminForm action={sendCampaignAction} submit="Envoyer maintenant" inline variant="night" confirm="Envoyer cette campagne aux abonnés confirmés ?"><input type="hidden" name="id" value={c.id} /></AdminForm>
                <AdminForm action={cancelCampaignAction} submit="Annuler la campagne" inline variant="danger" confirm="Annuler cette campagne ?"><input type="hidden" name="id" value={c.id} /></AdminForm>
              </div>
              {!sending.enabled && <p className="mt-3 text-xs text-red-600">Envoi bloqué : {sending.reasons.join(" ")}</p>}
            </Panel>
          )}
        </div>
        <Panel title={`Aperçu de l'e-mail · ${pv.subject}`}>
          <iframe title="Aperçu de la campagne" srcDoc={pv.html} sandbox="" className="h-[900px] w-full rounded-xl border border-line bg-white" />
        </Panel>
      </div>
    </>
  );
}
