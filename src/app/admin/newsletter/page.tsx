import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff, hasPermission } from "@/modules/auth/session";
import { AdminTitle, Panel, Pager, Stat, Table, Td } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Alert, Badge } from "@/components/ui/misc";
import { Input, Select } from "@/components/ui/form";
import { formatDate } from "@/lib/utils";
import { subscriberStats, parsePreferences, TOPICS } from "@/modules/newsletter/subscribers";
import { sendingStatus } from "@/modules/newsletter/campaigns";
import { adminDeleteSubscriberAction, adminUnsubscribeAction, newsletterAutoDraftAction, newsletterSendingAction } from "@/actions/admin-newsletter";
import { NEWSLETTER_TEMPLATES } from "@/modules/newsletter/templates";
import { getSetting } from "@/modules/settings/service";

export const metadata = { title: "Newsletter" };
export const dynamic = "force-dynamic";
const PER = 50;
const STATUS = { pending: { label: "en attente de confirmation", tone: "amber" }, confirmed: { label: "confirmé", tone: "green" }, unsubscribed: { label: "désinscrit", tone: "neutral" } } as const;

export default async function NewsletterAdmin({ searchParams }: { searchParams: Promise<{ statut?: string; q?: string; page?: string }> }) {
  const user = await requireStaff("customer:read");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.NewsletterSubscriberWhereInput = { ...(sp.statut && sp.statut in STATUS ? { status: sp.statut } : {}), ...(sp.q ? { email: { contains: sp.q, mode: "insensitive" } } : {}) };
  const [stats, rows, total, sending, campaigns] = await Promise.all([
    subscriberStats(),
    db.newsletterSubscriber.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER }),
    db.newsletterSubscriber.count({ where }),
    sendingStatus(),
    db.newsletterCampaign.count({ where: { status: { in: ["draft", "scheduled", "approved"] } } }),
  ]);
  const nlSettings = await getSetting("newsletter");
  const canWrite = hasPermission(user, "customer:write");
  return (
    <>
      <AdminTitle
        title="Newsletter"
        description="Abonnés (double opt-in), désinscriptions et export des inscriptions confirmées."
        actions={<>
          <Link href="/admin/newsletter/campagnes" className="rounded-xl bg-night-900 px-3 py-2 text-sm font-semibold text-white">Campagnes ({campaigns} en préparation)</Link>
          {canWrite && <a href="/api/admin/newsletter/export" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold">Exporter les confirmés (CSV)</a>}
        </>}
      />
      <Alert tone={sending.enabled ? "warning" : "info"} title={sending.enabled ? "Envoi activé" : "Envoi des newsletters désactivé"}>
        {sending.enabled ? "Les campagnes approuvées peuvent être envoyées." : sending.reasons.join(" ")} Seuls les abonnés ayant confirmé leur inscription reçoivent les campagnes.
      </Alert>
      <div className="my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Inscriptions confirmées" value={stats.confirmed} tone="green" />
        <Stat label="En attente de confirmation" value={stats.pending} hint="Ne reçoivent rien" tone="orange" />
        <Stat label="Désinscrits" value={stats.unsubscribed} />
        <Stat label="Total" value={stats.total} />
      </div>
      <form className="mb-4 flex flex-wrap gap-2" action="/admin/newsletter">
        <Input name="q" defaultValue={sp.q} placeholder="Rechercher une adresse" className="w-64" />
        <Select name="statut" defaultValue={sp.statut ?? ""} className="w-56"><option value="">Tous les statuts</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        <button className="h-10 rounded-xl bg-night-900 px-4 text-sm font-semibold text-white">Filtrer</button>
      </form>
      <Table head={["Adresse", "Statut", "Inscription", "Confirmation", "Origine", "Préférences", ""]} empty={rows.length === 0}>
        {rows.map((s) => {
          const st = STATUS[s.status as keyof typeof STATUS] ?? STATUS.pending;
          const prefs = parsePreferences(s.preferences);
          return (
            <tr key={s.id}>
              <Td className="font-medium">{s.email}</Td>
              <Td><Badge tone={st.tone}>{st.label}</Badge></Td>
              <Td>{formatDate(s.createdAt, true)}</Td>
              <Td>{s.consentAt ? formatDate(s.consentAt, true) : "—"}{s.unsubscribedAt && <p className="text-xs text-muted">désinscrit le {formatDate(s.unsubscribedAt)}</p>}</Td>
              <Td>{s.consentSource ?? "—"}</Td>
              <Td className="text-xs">{prefs.topics.map((t) => TOPICS[t]).join(", ") || "—"}{prefs.categories.length > 0 && <p className="text-muted">{prefs.categories.join(", ")}</p>}</Td>
              <Td>
                {canWrite && (
                  <div className="flex gap-2">
                    {s.status !== "unsubscribed" && <AdminForm action={adminUnsubscribeAction} submit="Désinscrire" inline variant="outline"><input type="hidden" name="id" value={s.id} /></AdminForm>}
                    <AdminForm action={adminDeleteSubscriberAction} submit="Effacer" inline variant="danger" confirm="Effacer définitivement cette adresse (droit à l'effacement) ?"><input type="hidden" name="id" value={s.id} /></AdminForm>
                  </div>
                )}
              </Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pages={Math.ceil(total / PER)} base={`/admin/newsletter?statut=${sp.statut ?? ""}&q=${encodeURIComponent(sp.q ?? "")}`} />
      {hasPermission(user, "settings:write") && (
        <Panel title="Interrupteur d'envoi" className="mt-6">
          <p className="mb-3 text-sm text-muted">À activer uniquement après avoir validé la connexion Resend (clé API et domaine d&apos;expédition). Désactivé, aucune campagne ne part, même approuvée ou programmée.</p>
          {nlSettings.sendingEnabled ? (
            <AdminForm action={newsletterSendingAction} submit="Désactiver l'envoi" variant="outline" inline><input type="hidden" name="enable" value="0" /></AdminForm>
          ) : (
            <AdminForm action={newsletterSendingAction} submit="Activer l'envoi" variant="danger" inline confirm="Autoriser l'envoi des newsletters commerciales ?">
              <input type="hidden" name="enable" value="1" />
              <Input name="confirm" placeholder="Tapez ACTIVER" className="w-40" autoComplete="off" aria-label="Confirmation" />
            </AdminForm>
          )}
        </Panel>
      )}
      {hasPermission(user, "settings:write") && (
        <Panel title="Préparation automatique des newsletters périodiques" className="mt-6">
          <p className="mb-3 text-sm text-muted">Crée seulement un <strong>brouillon</strong> à partir du catalogue réel (nouveautés, promotions ou sélection), au jour et à l&apos;heure choisis (heure de Paris). Aucun brouillon si aucun produit ne correspond. Rien n&apos;est approuvé ni envoyé automatiquement : vous relisez, vous vous envoyez un test, puis vous approuvez.</p>
          <AdminForm action={newsletterAutoDraftAction} submit="Enregistrer" inline>
            <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={nlSettings.autoDraft.enabled} className="accent-orange-500" /> Activer</label>
            <Select name="frequency" defaultValue={nlSettings.autoDraft.frequency} aria-label="Fréquence"><option value="hebdomadaire">Chaque semaine</option><option value="mensuelle">Chaque mois (1re semaine)</option></Select>
            <Select name="weekday" defaultValue={String(nlSettings.autoDraft.weekday)} aria-label="Jour">{["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"].map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</Select>
            <Select name="hour" defaultValue={String(nlSettings.autoDraft.hour)} aria-label="Heure">{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{h} h</option>)}</Select>
            <Select name="template" defaultValue={nlSettings.autoDraft.template} aria-label="Modèle">{Object.entries(NEWSLETTER_TEMPLATES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select>
          </AdminForm>
        </Panel>
      )}
      <Panel title="Où les visiteurs s'inscrivent" className="mt-6"><p className="text-sm text-muted">Pied de page (toutes les pages), page d&apos;accueil, bas de la boutique et page /newsletter (informations RGPD). Chaque inscription garde la date, l&apos;origine, l&apos;adresse IP et le libellé de consentement accepté.</p></Panel>
    </>
  );
}
