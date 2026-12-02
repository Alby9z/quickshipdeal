import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Panel, Table, Td } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import { CAMPAIGN_KINDS, CAMPAIGN_STATUS } from "@/modules/newsletter/selection";
import { getNavCategories } from "@/modules/catalog/repository";
import { createCampaignAction } from "@/actions/admin-newsletter";

export const metadata = { title: "Campagnes newsletter" };
export const dynamic = "force-dynamic";


export default async function Campaigns() {
  await requireStaff("promotion:write");
  const [rows, universes] = await Promise.all([db.newsletterCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 50 }), getNavCategories()]);
  return (
    <>
      <AdminTitle title="Campagnes newsletter" description="Préparées depuis le catalogue CJ : sélection automatique, relecture, prévisualisation, approbation, programmation." actions={<Link href="/admin/newsletter" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold">Abonnés</Link>} />
      <Alert tone="info" title="Aucun envoi automatique">Un produit importé depuis CJ ne déclenche jamais d&apos;e-mail. Une campagne est créée en brouillon ; seuls les produits publiés, avec photo et disponibles sont retenus, et la sélection est revérifiée à l&apos;envoi (produits dépubliés ou épuisés retirés).</Alert>
      <Panel title="Nouvelle campagne" className="my-6">
        <AdminForm action={createCampaignAction} submit="Préparer la campagne">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nom interne"><Input name="title" required placeholder="Nouveautés semaine 49" /></Field>
            <Field label="Type de sélection"><Select name="kind" defaultValue="new_published">{Object.entries(CAMPAIGN_KINDS).filter(([k]) => k !== "custom").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Objet de l'e-mail"><Input name="subject" required maxLength={120} placeholder="Nos nouveautés de la semaine" /></Field>
            <Field label="Pré-en-tête" hint="Texte affiché après l'objet dans la boîte de réception"><Input name="preheader" maxLength={140} /></Field>
            <Field label="Période (jours)" hint="Nouveautés publiées ou importées depuis"><Input name="sinceDays" type="number" min={1} max={90} defaultValue={14} /></Field>
            <Field label="Univers (facultatif)"><Select name="categorySlugs" defaultValue=""><option value="">Tous</option>{universes.map((u) => <option key={u.slug} value={u.slug}>{u.name}</option>)}</Select></Field>
            <Field label="Introduction" className="sm:col-span-2"><Textarea name="intro" className="min-h-20" maxLength={600} /></Field>
          </div>
        </AdminForm>
      </Panel>
      <Table head={["Campagne", "Type", "Statut", "Produits", "Programmée", "Statistiques"]} empty={rows.length === 0}>
        {rows.map((c) => {
          const st = CAMPAIGN_STATUS[c.status as keyof typeof CAMPAIGN_STATUS] ?? CAMPAIGN_STATUS.draft;
          return (
            <tr key={c.id}>
              <Td><Link href={`/admin/newsletter/campagnes/${c.id}`} className="font-semibold hover:text-electric-600">{c.title}</Link><p className="text-xs text-muted">{c.subject}</p></Td>
              <Td className="text-xs">{CAMPAIGN_KINDS[c.kind as keyof typeof CAMPAIGN_KINDS] ?? c.kind}</Td>
              <Td><Badge tone={st.tone}>{st.label}</Badge></Td>
              <Td>{c.productIds.length}</Td>
              <Td>{c.scheduledAt ? formatDate(c.scheduledAt, true) : "—"}</Td>
              <Td className="text-xs">{c.sentAt ? `${c.delivered ?? 0} / ${c.recipients ?? 0} envoyés` : "disponibles après envoi"}</Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
