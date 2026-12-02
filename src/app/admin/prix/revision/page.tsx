import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/modules/auth/session";
import { getSetting } from "@/modules/settings/service";
import { AdminTitle, Panel, Table, Td, Pager, Stat } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Input, Select, Field } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { centsToInput, formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { breakdown, RELIABILITY_LABEL, type Reliability } from "@/modules/pricing/revision";
import { vatLabel } from "@/modules/pricing/master-export";
import { previewRevision, type Inventory } from "@/modules/pricing/revision-service";
import { applyRevisionAction, createRevisionAction, editLineAction, rollbackRevisionAction, selectCategoryAction, selectLinesAction } from "@/actions/admin-pricing";

export const metadata = { title: "Révision des prix" };
export const dynamic = "force-dynamic";
const PER = 50;

const REL_TONE = { fiable: "green", moyenne: "amber", a_verifier: "red" } as const;
const pct = (from: number, to: number | null) => (to == null || from <= 0 ? null : ((to - from) / from) * 100);
type SP = { id?: string; fiabilite?: string; q?: string; page?: string; categorie?: string; statut?: string; vue?: string };

export default async function PriceRevisionPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireStaff("price:write");
  const sp = await searchParams;
  const [revisions, tax] = await Promise.all([db.priceRevision.findMany({ orderBy: { createdAt: "desc" }, take: 20, include: { _count: { select: { lines: true } } } }), getSetting("tax")]);
  const current = revisions.find((r) => r.id === sp.id) ?? revisions[0] ?? null;
  const page = Math.max(1, Number(sp.page) || 1);
  const vue = sp.vue ?? "";

  const where: Prisma.PriceRevisionLineWhereInput = current
    ? {
        revisionId: current.id,
        ...(sp.fiabilite ? { reliability: sp.fiabilite } : {}),
        ...(sp.q ? { OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { productId: sp.q }, { sku: { contains: sp.q, mode: "insensitive" } }] } : {}),
        ...(sp.categorie ? { category: sp.categorie } : {}),
        ...(sp.statut ? { productStatus: sp.statut } : {}),
        ...(vue === "perte" ? { currentMarginCents: { lt: 0 } } : {}),
        ...(vue === "selection" ? { selected: true } : {}),
        ...(vue === "modifies" ? { editedAt: { not: null } } : {}),
      }
    : { id: "__none__" };
  const [lines, total, stats, categories, preview] = current
    ? await Promise.all([
        db.priceRevisionLine.findMany({ where, orderBy: [{ name: "asc" }, { productId: "asc" }], skip: (page - 1) * PER, take: PER }),
        db.priceRevisionLine.count({ where }),
        db.priceRevisionLine.findMany({ where: { revisionId: current.id, variantId: null }, select: { currentPriceCents: true, proposedPriceCents: true, reliability: true, currentMarginCents: true, costCents: true, freightCents: true } }),
        db.priceRevisionLine.groupBy({ by: ["category"], where: { revisionId: current.id, variantId: null }, _count: true, orderBy: { category: "asc" } }),
        previewRevision(current.id),
      ])
    : [[], 0, [], [], null];
  const withPrice = stats.filter((s) => s.proposedPriceCents != null);
  const down = withPrice.filter((s) => s.proposedPriceCents! < s.currentPriceCents).length;
  const avg = withPrice.length ? withPrice.reduce((a, s) => a + (pct(s.currentPriceCents, s.proposedPriceCents) ?? 0), 0) / withPrice.length : 0;
  const lossNow = stats.filter((s) => s.currentMarginCents != null && s.currentMarginCents < 0).length;
  const altVat = current?.altVatBps ?? null;
  const lossAlt = altVat == null ? null : stats.filter((s) => s.costCents && s.freightCents != null && breakdown(s.currentPriceCents, s.costCents, s.freightCents, { vatBps: altVat, extraCents: current!.extraCents }).netMarginCents < 0).length;
  const inv = (current?.inventory ?? null) as Inventory | null;
  const qs = new URLSearchParams(Object.entries({ id: current?.id ?? "", fiabilite: sp.fiabilite ?? "", q: sp.q ?? "", categorie: sp.categorie ?? "", statut: sp.statut ?? "", vue }).filter(([, v]) => v));
  const base = `/admin/prix/revision?${qs.toString()}`;
  const draft = current?.status === "draft";

  return (
    <>
      <AdminTitle
        title="Révision des prix"
        description="Prix proposés = coût complet (achat CJ + transport CJ + frais de paiement) majoré, TVA en plus. Chaque calcul est une version conservée. Rien n'est appliqué sans votre validation, et les anciens prix restent restaurables."
        actions={<Link href="/admin/prix" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold">Prix et marges</Link>}
      />
      <Alert tone="info" title="Majoration, marge nette et taux de marge : trois chiffres différents">
        Majoration de 15 % : prix HT = coût complet × 1,15. La marge nette (prix HT − coût complet) vaut alors environ 13 % du prix HT : c&apos;est le taux de marge nette. La marge brute ne retire que le prix d&apos;achat. Calcul prudent : livraison offerte, donc chaque article couvre seul son transport CJ. Une variante sans prix propre suit le prix du produit, calculé sur la variante la plus chère.
      </Alert>

      <Panel title="Générer une nouvelle version" className="my-6">
        <AdminForm action={createRevisionAction} submit="Calculer (sans rien appliquer)" inline>
          <Field label="Majoration sur coût complet (%)"><Input name="markup" defaultValue="15" className="w-28" /></Field>
          <Field label="Régime du calcul"><Select name="vat" defaultValue="standard"><option value="standard">TVA standard {tax.defaultVatRateBps / 100} % (simulation franchise jointe)</option><option value="franchise">Franchise en base (simulation TVA jointe)</option></Select></Field>
          <Field label="Note"><Input name="note" placeholder="facultatif" className="w-56" /></Field>
        </AdminForm>
        <p className="mt-2 text-xs text-muted">Régime de TVA actuellement réglé : <strong>{tax.vatMode === "STANDARD" ? "TVA standard" : tax.vatMode === "FRANCHISE" ? "Franchise" : "non réglé"}</strong>. Appliquer des prix exige un régime réglé et identique à celui du calcul. Brouillons inclus dans le calcul, mais jamais présélectionnés.</p>
      </Panel>

      {revisions.length > 0 && (
        <Panel title="Versions" className="mb-6">
          <ul className="flex flex-wrap gap-2 text-sm">
            {revisions.map((r) => (
              <li key={r.id}><Link href={`/admin/prix/revision?id=${r.id}`} className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 ${r.id === current?.id ? "border-orange-500 bg-orange-50" : "border-line"}`}>{formatDate(r.createdAt, true)} · +{r.markupBps / 100} % · {vatLabel(r.vatBps)} · {r._count.lines} lignes <Badge tone={r.status === "applied" ? "green" : r.status === "rolled_back" ? "neutral" : "electric"}>{r.status === "applied" ? "appliquée" : r.status === "rolled_back" ? "annulée" : "brouillon"}</Badge></Link></li>
            ))}
          </ul>
        </Panel>
      )}

      {inv && (
        <Panel title={`Inventaire du catalogue (même lecture que cette version, ${formatDate(new Date(inv.generatedAt), true)})`} className="mb-6">
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3 lg:grid-cols-4">
            {([
              ["Produits en base (supprimés compris)", inv.total], ["Publiés", inv.published], ["Visibles en boutique", inv.visibleInShop], ["Brouillons", inv.draft],
              ["Archivés", inv.archived], ["Supprimés", inv.deleted], ["Liés à CJ", inv.cjLinked], ["Créés manuellement", inv.manual],
              ["Avec variantes", `${inv.withVariants} (${inv.variants} variantes)`], ["Sans référence fournisseur", inv.noSupplierRef], ["Sans coût fiable (à vérifier)", inv.noReliableCost], ["Épuisés ou retirés", inv.outOfStock],
              ["Sans photo", inv.withoutImage], ["Sans catégorie", inv.withoutCategory], ["Doublons détectés", inv.duplicates.length],
            ] as [string, React.ReactNode][]).map(([k, v]) => <div key={k} className="flex justify-between gap-2 border-b border-line py-1"><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
          </dl>
          {inv.duplicates.length > 0 && (
            <details className="mt-3 text-xs"><summary className="cursor-pointer font-semibold">Voir les doublons (rien n&apos;est supprimé automatiquement)</summary>
              <ul className="mt-2 space-y-1">{inv.duplicates.map((d) => <li key={`${d.kind}-${d.key}`}>{d.kind === "nom" ? "Même nom" : d.kind === "pid_cj" ? "Même produit CJ" : "Même variante CJ"} « {d.key} » : {d.productIds.map((id) => <Link key={id} href={`/admin/produits/${id}`} className="mr-2 underline">{id}</Link>)}</li>)}</ul>
            </details>
          )}
          <Link href="/api/admin/prix-revision/inventaire" prefetch={false} className="mt-3 inline-block text-sm font-semibold text-electric-600 underline">Exporter l&apos;inventaire complet (un produit par ligne, identifiants internes)</Link>
        </Panel>
      )}

      {current && (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Produits avec prix proposé" value={`${withPrice.length} / ${stats.length}`} hint={`${stats.filter((s) => s.reliability === "a_verifier").length} à vérifier, non tarifés`} />
            <Stat label="Baisses de prix" value={down} hint={`Variation moyenne ${avg.toFixed(1)} %`} tone="green" />
            <Stat label={`À perte au prix actuel (${vatLabel(current.vatBps)})`} value={lossNow} hint="Livraison offerte, transport CJ compté" tone="red" />
            <Stat label={`À perte au prix actuel (${altVat == null ? "simulation" : vatLabel(altVat)})`} value={lossAlt ?? "—"} hint="Simulation de l'autre régime" tone="orange" />
          </div>

          <form className="mb-3 flex flex-wrap items-end gap-2" action="/admin/prix/revision">
            <input type="hidden" name="id" value={current.id} />
            <Input name="q" defaultValue={sp.q} placeholder="Nom, SKU ou identifiant" className="w-56" />
            <Select name="categorie" defaultValue={sp.categorie ?? ""} className="w-48"><option value="">Toutes catégories</option>{categories.map((c) => c.category && <option key={c.category} value={c.category}>{c.category} ({c._count})</option>)}</Select>
            <Select name="statut" defaultValue={sp.statut ?? ""} className="w-36"><option value="">Tous statuts</option><option value="PUBLISHED">Publiés</option><option value="DRAFT">Brouillons</option></Select>
            <Select name="fiabilite" defaultValue={sp.fiabilite ?? ""} className="w-40"><option value="">Toutes fiabilités</option><option value="fiable">Fiable</option><option value="moyenne">Moyenne</option><option value="a_verifier">À vérifier</option></Select>
            <Select name="vue" defaultValue={vue} className="w-48"><option value="">Toutes les lignes</option><option value="selection">Sélection seulement</option><option value="perte">À perte au prix actuel</option><option value="modifies">Modifiés à la main</option></Select>
            <button className="h-10 rounded-xl bg-night-900 px-4 text-sm font-semibold text-white">Filtrer</button>
            <a href={`/api/admin/prix-revision/${current.id}`} className="grid h-10 place-items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold">Tableau maître (CSV)</a>
            <a href={`/api/admin/prix-revision/${current.id}?vue=resume`} className="grid h-10 place-items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold">Résumé (CSV)</a>
          </form>

          {draft && sp.categorie && (
            <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Catégorie « {sp.categorie} » :</span>
              {(["1", "0"] as const).map((sel) => (
                <AdminForm key={sel} action={selectCategoryAction} submit={sel === "1" ? "Tout sélectionner" : "Tout retirer"} inline variant="outline">
                  <input type="hidden" name="revisionId" value={current.id} />
                  <input type="hidden" name="category" value={sp.categorie} />
                  <input type="hidden" name="selected" value={sel} />
                </AdminForm>
              ))}
            </div>
          )}

          <Table head={["Produit / variante", "Coût CJ", "Livraison CJ", "Coût complet", "Prix actuel", "Prix proposé", "Variation", "Marge après coûts", "Simulation", "Fiabilité", "Sélection"]} empty={lines.length === 0}>
            {lines.map((l) => {
              const v = pct(l.currentPriceCents, l.proposedPriceCents);
              const editable = draft && !l.inheritsPrice && l.reliability !== "a_verifier" && l.proposedPriceCents != null;
              return (
                <tr key={l.id} className={l.variantId ? "bg-surface/40" : ""}>
                  <Td>
                    <span className={l.variantId ? "pl-4 text-xs" : "font-medium"}>{l.name}</span>
                    <p className="text-[11px] text-muted">{l.variantId ?? l.productId}{l.productStatus !== "PUBLISHED" ? ` · ${l.productStatus === "DRAFT" ? "brouillon" : l.productStatus}` : ""}{l.inheritsPrice ? " · suit le prix du produit" : ""}{l.stock != null ? ` · stock CJ ${l.stock}` : ""}</p>
                    {l.issues.length > 0 && <p className="text-xs text-red-600">{l.issues.join(" · ")}</p>}
                  </Td>
                  <Td>{l.costCents == null ? "—" : formatEuros(l.costCents)}</Td>
                  <Td>{l.freightCents == null ? <span className="text-red-600">inconnue</span> : formatEuros(l.freightCents)}{l.freightMethod && <p className="text-[11px] text-muted">{l.freightMethod}</p>}</Td>
                  <Td>{l.fullCostCents == null ? "—" : formatEuros(l.fullCostCents)}</Td>
                  <Td>{formatEuros(l.currentPriceCents)}</Td>
                  <Td className="font-semibold">
                    {l.proposedPriceCents == null ? "—" : formatEuros(l.proposedPriceCents)}
                    {l.editedAt && <p className="text-[11px] font-normal text-muted">modifié (calculé {l.computedPriceCents == null ? "—" : formatEuros(l.computedPriceCents)})</p>}
                    {editable && (
                      <AdminForm action={editLineAction} submit="OK" inline variant="outline">
                        <input type="hidden" name="revisionId" value={current.id} />
                        <input type="hidden" name="lineId" value={l.id} />
                        <Input name="price" defaultValue={centsToInput(l.proposedPriceCents)} aria-label={`Prix proposé pour ${l.name}`} className="h-8 w-20 text-xs" />
                      </AdminForm>
                    )}
                  </Td>
                  <Td className={v == null ? "" : v < 0 ? "text-emerald-700" : "text-red-600"}>{v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(1)} %`}</Td>
                  <Td>{l.netMarginCents == null ? "—" : formatEuros(l.netMarginCents)}<p className="text-xs text-muted">actuelle {l.currentMarginCents == null ? "—" : formatEuros(l.currentMarginCents)}</p></Td>
                  <Td className="text-xs">{l.altProposedPriceCents == null ? "—" : formatEuros(l.altProposedPriceCents)}<p className="text-muted">marge {l.altMarginCents == null ? "—" : formatEuros(l.altMarginCents)}</p></Td>
                  <Td><Badge tone={REL_TONE[l.reliability as keyof typeof REL_TONE] ?? "neutral"}>{RELIABILITY_LABEL[l.reliability as Reliability] ?? l.reliability}</Badge></Td>
                  <Td>
                    {draft && !l.inheritsPrice && l.reliability !== "a_verifier" && l.proposedPriceCents != null ? (
                      <AdminForm action={selectLinesAction} submit={l.selected ? "Retirer" : "Inclure"} inline variant="outline">
                        <input type="hidden" name="revisionId" value={current.id} />
                        <input type="hidden" name="lineIds" value={l.id} />
                        <input type="hidden" name="selected" value={l.selected ? "0" : "1"} />
                      </AdminForm>
                    ) : (
                      <span className="text-xs text-muted">{l.appliedAt ? "appliqué" : l.inheritsPrice ? "avec le produit" : l.selected ? "oui" : "non"}</span>
                    )}
                  </Td>
                </tr>
              );
            })}
          </Table>
          <Pager page={page} pages={Math.ceil(total / PER)} base={base} />

          {draft && preview && (
            <Panel title="Prévisualisation et application" className="mt-6">
              <p className="mb-2 text-sm">
                Si vous appliquez maintenant : <strong>{preview.changes.length}</strong> prix changent ({preview.up} hausses, {preview.down} baisses), {preview.unchanged} restent identiques
                {preview.loss > 0 && <span className="text-red-600"> · {preview.loss} à perte (impossible : vérifiez)</span>}.
              </p>
              <details className="mb-4 text-xs"><summary className="cursor-pointer font-semibold">Voir les {preview.changes.length} changements</summary>
                <ul className="mt-2 max-h-64 space-y-0.5 overflow-y-auto">{preview.changes.map((c) => <li key={c.id}>{c.name} : {formatEuros(c.currentPriceCents)} → <strong>{formatEuros(c.proposedPriceCents!)}</strong></li>)}</ul>
              </details>
              <p className="mb-3 text-xs text-muted">Seules les lignes sélectionnées, fiables ou moyennes, sont appliquées. Un produit dont le prix a changé depuis la génération est ignoré. Chaque changement est historisé et réversible.</p>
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
