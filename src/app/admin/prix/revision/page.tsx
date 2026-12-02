import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/modules/auth/session";
import { getSetting } from "@/modules/settings/service";
import { AdminTitle, Panel, Table, Td, Pager, Stat } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Input, Select, Field } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { applyRevisionAction, createRevisionAction, rollbackRevisionAction, selectLinesAction } from "@/actions/admin-pricing";

export const metadata = { title: "Révision des prix" };
export const dynamic = "force-dynamic";
const PER = 50;

const REL_TONE = { fiable: "green", moyenne: "amber", faible: "red" } as const;
const pct = (from: number, to: number | null) => (to == null || from <= 0 ? null : ((to - from) / from) * 100);

export default async function PriceRevisionPage({ searchParams }: { searchParams: Promise<{ id?: string; fiabilite?: string; q?: string; page?: string; sens?: string }> }) {
  await requireStaff("price:write");
  const sp = await searchParams;
  const [revisions, tax] = await Promise.all([db.priceRevision.findMany({ orderBy: { createdAt: "desc" }, take: 10, include: { _count: { select: { lines: true } } } }), getSetting("tax")]);
  const current = revisions.find((r) => r.id === sp.id) ?? revisions[0] ?? null;
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.PriceRevisionLineWhereInput = current
    ? {
        revisionId: current.id,
        ...(sp.fiabilite ? { reliability: sp.fiabilite } : {}),
        ...(sp.q ? { name: { contains: sp.q, mode: "insensitive" } } : {}),
      }
    : { id: "__none__" };
  const [lines, total, stats] = current
    ? await Promise.all([
        db.priceRevisionLine.findMany({ where, orderBy: { name: "asc" }, skip: (page - 1) * PER, take: PER }),
        db.priceRevisionLine.count({ where }),
        db.priceRevisionLine.findMany({ where: { revisionId: current.id, variantId: null }, select: { currentPriceCents: true, proposedPriceCents: true, reliability: true, netMarginCents: true, currentMarginCents: true, selected: true } }),
      ])
    : [[], 0, []];
  const withPrice = stats.filter((s) => s.proposedPriceCents != null);
  const down = withPrice.filter((s) => s.proposedPriceCents! < s.currentPriceCents).length;
  const avg = withPrice.length ? withPrice.reduce((a, s) => a + (pct(s.currentPriceCents, s.proposedPriceCents) ?? 0), 0) / withPrice.length : 0;
  const lossNow = stats.filter((s) => s.currentMarginCents != null && s.currentMarginCents < 0).length;
  const base = `/admin/prix/revision?id=${current?.id ?? ""}&fiabilite=${sp.fiabilite ?? ""}&q=${encodeURIComponent(sp.q ?? "")}`;

  return (
    <>
      <AdminTitle
        title="Révision des prix"
        description="Prix proposés = coût complet (achat CJ + transport CJ + frais de paiement) majoré, TVA en plus. Rien n'est appliqué sans votre validation ; les anciens prix sont conservés pour un retour arrière."
        actions={<Link href="/admin/prix" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold">Prix et marges</Link>}
      />
      <Alert tone="info" title="Majoration ≠ marge nette">
        Une majoration de 15 % signifie : prix HT = coût complet × 1,15. La marge nette est alors d&apos;environ 13 % du prix HT. Calcul prudent : livraison offerte (chaque article couvre son transport CJ), donc le seuil de livraison gratuite ne crée jamais de vente à perte.
      </Alert>

      <Panel title="Générer une proposition" className="my-6">
        <AdminForm action={createRevisionAction} submit="Calculer (sans rien appliquer)" inline>
          <Field label="Majoration sur coût complet (%)"><Input name="markup" defaultValue="15" className="w-28" /></Field>
          <Field label="TVA"><Select name="vat" defaultValue="standard"><option value="standard">TVA standard {tax.defaultVatRateBps / 100} %</option><option value="franchise">Franchise (sans TVA)</option></Select></Field>
          <Field label="Note"><Input name="note" placeholder="facultatif" className="w-56" /></Field>
        </AdminForm>
        <p className="mt-2 text-xs text-muted">Régime de TVA actuellement réglé : <strong>{tax.vatMode === "STANDARD" ? "TVA standard" : tax.vatMode === "FRANCHISE" ? "Franchise" : "non réglé"}</strong>. L&apos;application des prix exige un régime réglé et identique à celui du calcul.</p>
      </Panel>

      {revisions.length > 0 && (
        <Panel title="Propositions" className="mb-6">
          <ul className="flex flex-wrap gap-2 text-sm">
            {revisions.map((r) => (
              <li key={r.id}><Link href={`/admin/prix/revision?id=${r.id}`} className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 ${r.id === current?.id ? "border-orange-500 bg-orange-50" : "border-line"}`}>{formatDate(r.createdAt, true)} · +{r.markupBps / 100} % · TVA {r.vatBps / 100} % <Badge tone={r.status === "applied" ? "green" : r.status === "rolled_back" ? "neutral" : "electric"}>{r.status === "applied" ? "appliquée" : r.status === "rolled_back" ? "annulée" : "brouillon"}</Badge></Link></li>
            ))}
          </ul>
        </Panel>
      )}

      {current && (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Produits avec prix proposé" value={`${withPrice.length} / ${stats.length}`} hint={`${stats.length - withPrice.length} coût(s) manquant(s)`} />
            <Stat label="Baisses de prix" value={down} hint={`Variation moyenne ${avg.toFixed(1)} %`} tone="green" />
            <Stat label="Fiabilité faible" value={stats.filter((s) => s.reliability === "faible").length} hint="Jamais appliqués" tone="red" />
            <Stat label="À perte au prix actuel" value={lossNow} hint="Livraison offerte, transport CJ compté" tone="orange" />
          </div>

          <form className="mb-4 flex flex-wrap items-end gap-2" action="/admin/prix/revision">
            <input type="hidden" name="id" value={current.id} />
            <Input name="q" defaultValue={sp.q} placeholder="Rechercher un produit" className="w-64" />
            <Select name="fiabilite" defaultValue={sp.fiabilite ?? ""} className="w-44"><option value="">Toutes fiabilités</option><option value="fiable">Fiable</option><option value="moyenne">Moyenne</option><option value="faible">Faible</option></Select>
            <button className="h-10 rounded-xl bg-night-900 px-4 text-sm font-semibold text-white">Filtrer</button>
            <a href={`/api/admin/prix-revision/${current.id}`} className="grid h-10 place-items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold">Exporter en CSV</a>
          </form>

          <Table head={["Produit / variante", "Prix CJ", "Livraison CJ", "Coût complet", "Prix actuel", "Prix proposé", "Variation", "Marge nette", "Fiabilité", "Sélection"]} empty={lines.length === 0}>
            {lines.map((l) => {
              const v = pct(l.currentPriceCents, l.proposedPriceCents);
              return (
                <tr key={l.id} className={l.variantId ? "bg-surface/40" : ""}>
                  <Td><span className={l.variantId ? "pl-4 text-xs" : "font-medium"}>{l.name}</span>{l.issues.length > 0 && <p className="text-xs text-red-600">{l.issues.join(" · ")}</p>}</Td>
                  <Td>{l.costCents == null ? "—" : formatEuros(l.costCents)}</Td>
                  <Td>{l.freightCents == null ? <span className="text-red-600">inconnu</span> : formatEuros(l.freightCents)}</Td>
                  <Td>{l.fullCostCents == null ? "—" : formatEuros(l.fullCostCents)}</Td>
                  <Td>{formatEuros(l.currentPriceCents)}</Td>
                  <Td className="font-semibold">{l.proposedPriceCents == null ? "—" : formatEuros(l.proposedPriceCents)}</Td>
                  <Td className={v == null ? "" : v < 0 ? "text-emerald-700" : "text-red-600"}>{v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(1)} %`}</Td>
                  <Td>{l.netMarginCents == null ? "—" : formatEuros(l.netMarginCents)}<p className="text-xs text-muted">actuelle {l.currentMarginCents == null ? "—" : formatEuros(l.currentMarginCents)}</p></Td>
                  <Td><Badge tone={REL_TONE[l.reliability as keyof typeof REL_TONE] ?? "neutral"}>{l.reliability}</Badge></Td>
                  <Td>
                    {current.status === "draft" && l.reliability !== "faible" && l.proposedPriceCents != null ? (
                      <AdminForm action={selectLinesAction} submit={l.selected ? "Retirer" : "Inclure"} inline variant="outline">
                        <input type="hidden" name="revisionId" value={current.id} />
                        <input type="hidden" name="lineIds" value={l.id} />
                        <input type="hidden" name="selected" value={l.selected ? "0" : "1"} />
                      </AdminForm>
                    ) : (
                      <span className="text-xs text-muted">{l.appliedAt ? "appliqué" : l.selected ? "oui" : "non"}</span>
                    )}
                  </Td>
                </tr>
              );
            })}
          </Table>
          <Pager page={page} pages={Math.ceil(total / PER)} base={base} />

          {current.status === "draft" && (
            <Panel title="Appliquer cette proposition" className="mt-6">
              <p className="mb-3 text-sm text-muted">Seules les lignes sélectionnées, de fiabilité « fiable » ou « moyenne », sont appliquées. Un produit dont le prix a changé depuis la génération est ignoré. Chaque changement est historisé et réversible.</p>
              <AdminForm action={applyRevisionAction} submit="Appliquer les prix" inline variant="danger" confirm="Appliquer les nouveaux prix sur la boutique ?">
                <input type="hidden" name="revisionId" value={current.id} />
                <Field label="Tapez APPLIQUER"><Input name="confirm" className="w-40" autoComplete="off" /></Field>
              </AdminForm>
            </Panel>
          )}
          {current.status === "applied" && (
            <Panel title="Retour arrière" className="mt-6">
              <AdminForm action={rollbackRevisionAction} submit="Restaurer les anciens prix" variant="outline" confirm="Restaurer les prix d'avant cette révision ?">
                <input type="hidden" name="revisionId" value={current.id} />
              </AdminForm>
            </Panel>
          )}
        </>
      )}
    </>
  );
}
