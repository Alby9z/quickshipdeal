import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Panel, Table, Td } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import { CAMPAIGN_KINDS, CAMPAIGN_STATUS } from "@/modules/newsletter/selection";
import { BRAND_BANNERS, NEWSLETTER_TEMPLATES, templateOf } from "@/modules/newsletter/templates";
import { getNavCategories } from "@/modules/catalog/repository";
import { createCampaignAction, duplicateCampaignAction } from "@/actions/admin-newsletter";

export const metadata = { title: "Campagnes newsletter" };
export const dynamic = "force-dynamic";

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 1000) / 10} %` : "—");

export default async function Campaigns({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  await requireStaff("promotion:write");
  const { statut } = await searchParams;
  const filter = statut && statut in CAMPAIGN_STATUS ? statut : undefined;
  const [rows, universes, counts] = await Promise.all([
    db.newsletterCampaign.findMany({ where: filter ? { status: filter } : {}, orderBy: { createdAt: "desc" }, take: 100 }),
    getNavCategories(),
    db.newsletterCampaign.groupBy({ by: ["status"], _count: true }),
  ]);
  const ids = rows.map((r) => r.id);
  const [opened, clicked] = ids.length
    ? await Promise.all([
        db.newsletterDelivery.groupBy({ by: ["campaignId"], where: { campaignId: { in: ids }, openedAt: { not: null } }, _count: true }),
        db.newsletterDelivery.groupBy({ by: ["campaignId"], where: { campaignId: { in: ids }, clickedAt: { not: null } }, _count: true }),
      ])
    : [[], []];
  const countOf = (arr: { campaignId: string; _count: number }[], id: string) => arr.find((x) => x.campaignId === id)?._count ?? 0;
  return (
    <>
      <AdminTitle title="Campagnes newsletter" description="Modèles professionnels, contenu réel du catalogue, aperçu ordinateur et mobile, test, programmation et statistiques." actions={<Link href="/admin/newsletter" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold">Abonnés</Link>} />
      <Alert tone="info" title="Aucun envoi automatique">Une campagne est créée en brouillon. Seuls les produits publiés, avec photo et disponibles sont retenus, et tout (produits, prix, offres) est revérifié au rendu et à l&apos;envoi. L&apos;envoi aux abonnés exige une approbation ET l&apos;interrupteur d&apos;envoi activé.</Alert>

      <Panel title="Nouvelle campagne à partir d'un modèle" className="my-6">
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Object.entries(NEWSLETTER_TEMPLATES).map(([k, t]) => (
            <div key={k} className="overflow-hidden rounded-xl border border-line bg-surface">
              <Image src={BRAND_BANNERS[t.banner].file} alt="" width={600} height={240} className="h-24 w-full object-cover" />
              <div className="p-3"><p className="text-sm font-bold text-night-900">{t.label}</p><p className="mt-1 text-xs text-muted">{t.description}</p></div>
            </div>
          ))}
        </div>
        <AdminForm action={createCampaignAction} submit="Créer le brouillon">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Modèle"><Select name="template" defaultValue="nouveautes">{Object.entries(NEWSLETTER_TEMPLATES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select></Field>
            <Field label="Nom interne"><Input name="title" required maxLength={120} placeholder="Nouveautés semaine 51" /></Field>
            <Field label="Objet de l'e-mail" hint="Vide = objet proposé par le modèle"><Input name="subject" maxLength={120} /></Field>
            <Field label="Pré-en-tête" hint="Vide = texte proposé par le modèle"><Input name="preheader" maxLength={140} /></Field>
            <Field label="Sélection automatique de départ"><Select name="kind" defaultValue=""><option value="">Celle du modèle</option>{Object.entries(CAMPAIGN_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Période (jours)" hint="Pour les nouveautés : produits publiés depuis"><Input name="sinceDays" type="number" min={1} max={90} defaultValue={14} /></Field>
            <Field label="Univers (facultatif)"><Select name="categorySlugs" defaultValue=""><option value="">Tous</option>{universes.map((u) => <option key={u.slug} value={u.slug}>{u.name}</option>)}</Select></Field>
            <Field label="Texte d'accroche (facultatif)" hint="Vide = texte du modèle"><Textarea name="intro" className="min-h-16" maxLength={800} /></Field>
          </div>
        </AdminForm>
      </Panel>

      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">Historique :</span>
        <Link href="/admin/newsletter/campagnes" className={`rounded-full border px-3 py-1 ${!filter ? "border-night-900 bg-night-900 text-white" : "border-line bg-white"}`}>Toutes ({counts.reduce((a, c) => a + c._count, 0)})</Link>
        {Object.entries(CAMPAIGN_STATUS).map(([k, v]) => {
          const n = counts.find((c) => c.status === k)?._count ?? 0;
          return n ? <Link key={k} href={`/admin/newsletter/campagnes?statut=${k}`} className={`rounded-full border px-3 py-1 ${filter === k ? "border-night-900 bg-night-900 text-white" : "border-line bg-white"}`}>{v.label} ({n})</Link> : null;
        })}
      </div>
      <Table head={["Campagne", "Modèle", "Statut", "Produits", "Programmée / envoyée", "Envoyés", "Ouvertures", "Clics", ""]} empty={rows.length === 0}>
        {rows.map((c) => {
          const st = CAMPAIGN_STATUS[c.status as keyof typeof CAMPAIGN_STATUS] ?? CAMPAIGN_STATUS.draft;
          const sent = c.delivered ?? 0;
          return (
            <tr key={c.id}>
              <Td><Link href={`/admin/newsletter/campagnes/${c.id}`} className="font-semibold hover:text-electric-600">{c.title}</Link><p className="text-xs text-muted">{c.subject}</p></Td>
              <Td className="text-xs">{templateOf(c.template).label}</Td>
              <Td><Badge tone={st.tone}>{st.label}</Badge></Td>
              <Td>{c.productIds.length + c.selectionProductIds.length}</Td>
              <Td className="text-xs">{c.sentAt ? `envoyée ${formatDate(c.sentAt, true)}` : c.scheduledAt ? formatDate(c.scheduledAt, true) : "—"}</Td>
              <Td className="text-xs">{c.sentAt ? `${sent} / ${c.recipients ?? 0}` : "—"}</Td>
              <Td className="text-xs">{c.sentAt ? `${countOf(opened, c.id)} (${pct(countOf(opened, c.id), sent)})` : "—"}</Td>
              <Td className="text-xs">{c.sentAt ? `${countOf(clicked, c.id)} (${pct(countOf(clicked, c.id), sent)})` : "—"}</Td>
              <Td><AdminForm action={duplicateCampaignAction} submit="Dupliquer" inline variant="outline"><input type="hidden" name="id" value={c.id} /></AdminForm></Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
