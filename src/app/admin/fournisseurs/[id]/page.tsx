import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff, hasPermission } from "@/modules/auth/session";
import { AdminTitle, Panel, Table, Td, Pager } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { SupplierFields } from "@/components/admin/supplier-fields";
import { Input, Select } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { saveSupplierAction, supplierSyncAction, supplierCsvImportAction, linkSupplierProductAction, cjTestConnectionAction, cjSyncNowAction, cjOrderModeAction } from "@/actions/admin-ops";
import { cjTokenInfo } from "@/integrations/cj/client";
import { adapterStatus } from "@/modules/suppliers/service";
import { formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { CJ_SYNC_KIND } from "@/modules/suppliers/cj-sync";
import { getSetting } from "@/modules/settings/service";

export const metadata = { title: "Fournisseur" };
const PER = 50;

export default async function SupplierDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const user = await requireStaff("supplier:read");
  const { id } = await params;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const s = await db.supplier.findFirst({ where: { id, deletedAt: null } });
  if (!s) notFound();
  const [refs, total, syncs] = await Promise.all([
    db.supplierProduct.findMany({ where: { supplierId: id }, orderBy: { externalSku: "asc" }, skip: (page - 1) * PER, take: PER, include: { product: { select: { id: true, name: true, sku: true } } } }),
    db.supplierProduct.count({ where: { supplierId: id } }),
    db.supplierSync.findMany({ where: { supplierId: id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const canWrite = hasPermission(user, "supplier:write");
  const canSettings = hasPermission(user, "settings:write");
  const status = adapterStatus(s.type);
  const isCj = s.type === "CJDROPSHIPPING";
  const [cjToken, cjMapped, cjCats, cjLastTest, cjLastSync] = isCj
    ? await Promise.all([
        cjTokenInfo(),
        db.supplierCategoryMap.count({ where: { supplierId: id, categoryId: { not: null } } }),
        db.supplierCategoryMap.count({ where: { supplierId: id } }),
        db.auditLog.findFirst({ where: { action: "supplier.cj_test", entityId: id }, orderBy: { createdAt: "desc" }, select: { createdAt: true, changes: true } }),
        db.supplierSync.findFirst({ where: { supplierId: id, kind: CJ_SYNC_KIND }, orderBy: { createdAt: "desc" } }),
      ])
    : [null, 0, 0, null, null];
  const cjOrderMode = isCj ? (await getSetting("cj")).orderMode : "off";
  const lastTest = cjLastTest ? { at: cjLastTest.createdAt, ...((cjLastTest.changes ?? {}) as { ok?: boolean; error?: string }) } : null;
  const syncLog = Array.isArray(cjLastSync?.log) ? (cjLastSync.log as unknown[]).map(String).slice(0, 5) : [];
  return (
    <>
      <AdminTitle title={s.name} actions={<Link href="/admin/fournisseurs" className="text-sm text-muted">← Fournisseurs</Link>} />
      {status === "not_configured" && <Alert tone="warning" title="Intégration API non configurée">Les synchronisations automatiques et la transmission des commandes ne fonctionneront pas tant que les accès API ne sont pas renseignés dans les variables d&apos;environnement et que l&apos;intégration n&apos;est pas activée. Utilisez l&apos;import CSV et la saisie manuelle.</Alert>}
      <div className="mt-4 grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {canWrite && <Panel title="Informations"><AdminForm action={saveSupplierAction} submit="Enregistrer"><SupplierFields s={s} /></AdminForm></Panel>}
          <Panel title={`Références fournisseur (${total})`}>
            <Table head={["SKU fournisseur", "Titre", "Prix d'achat HT", "Stock", "Dernière mise à jour", "Produit lié"]} empty={refs.length === 0}>
              {refs.map((r) => (
                <tr key={r.id}>
                  <Td className="font-mono text-xs">{r.externalSku}</Td><Td>{r.title ?? "—"}</Td>
                  <Td>{r.costPriceCents == null ? "—" : formatEuros(r.costPriceCents)}</Td><Td>{r.stockQuantity ?? "—"}</Td><Td>{formatDate(r.lastSyncedAt, true)}</Td>
                  <Td>
                    {r.product && <Link href={`/admin/produits/${r.product.id}`} className="mb-1 block text-xs text-electric-600">{r.product.name}</Link>}
                    {canWrite && <AdminForm action={linkSupplierProductAction} submit="Lier" inline><input type="hidden" name="supplierProductId" value={r.id} /><Input name="productSku" defaultValue={r.product?.sku ?? ""} placeholder="SKU boutique" className="h-9 w-32" /></AdminForm>}
                  </Td>
                </tr>
              ))}
            </Table>
            <Pager page={page} pages={Math.ceil(total / PER)} base={`/admin/fournisseurs/${id}`} />
          </Panel>
        </div>
        <div className="space-y-6">
          {isCj && (
            <Panel title="Connexion CJdropshipping">
              <dl className="mb-4 space-y-3 text-sm">
                <div>
                  <dt className="font-semibold text-night-900">Connexion</dt>
                  <dd className="text-muted">
                    {status === "not_configured" ? (
                      <><Badge tone="red">Non configurée</Badge> CJ_API_KEY absente des variables d&apos;environnement Vercel.</>
                    ) : lastTest && lastTest.ok === false && (!cjToken || lastTest.at > cjToken.updatedAt) ? (
                      <><Badge tone="red">Erreur</Badge> Dernier test le {formatDate(lastTest.at, true)} : {lastTest.error ?? "échec"}</>
                    ) : cjToken ? (
                      <><Badge tone="green">Connectée</Badge> Compte {cjToken.accountId ?? "?"}, jeton obtenu le {formatDate(cjToken.updatedAt, true)}, valable jusqu&apos;au {formatDate(cjToken.accessTokenExpiresAt)}.</>
                    ) : (
                      <><Badge tone="amber">Jamais vérifiée</Badge> Clé API présente : cliquez sur « Tester la connexion ».</>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-night-900">Synchronisation automatique (toutes les 6 h)</dt>
                  <dd className="text-muted">
                    {!cjLastSync ? (
                      <><Badge tone="amber">Aucune encore</Badge> Elle démarre dès qu&apos;un produit CJ est importé et que le taux USD → EUR est renseigné.</>
                    ) : (
                      <>
                        <Badge tone={cjLastSync.status === "SUCCESS" ? "green" : cjLastSync.status === "RUNNING" ? "electric" : cjLastSync.status === "PARTIAL" ? "amber" : "red"}>{cjLastSync.status}</Badge>{" "}
                        le {formatDate(cjLastSync.createdAt, true)} : {cjLastSync.itemsUpdated}/{cjLastSync.itemsTotal} mis à jour, {cjLastSync.errorsCount} erreur(s).
                        {syncLog.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs">{syncLog.map((l, i) => <li key={i}>{l}</li>)}</ul>}
                      </>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-night-900">Transmission des commandes à CJ</dt>
                  <dd className="text-muted">
                    {cjOrderMode === "off" && <><Badge tone="neutral">Désactivée</Badge> Les commandes payées passent en « à transmettre manuellement » : rien n&apos;est commandé chez CJ automatiquement.</>}
                    {cjOrderMode === "sandbox" && <><Badge tone="electric">Bac à sable</Badge> Chaque commande payée est envoyée au bac à sable CJ pour test (aucun achat, aucune expédition) et reste à transmettre manuellement.</>}
                    {cjOrderMode === "live_unpaid" && <><Badge tone="amber">Active, sans paiement</Badge> Chaque commande payée est créée chez CJ sans être payée. Réglez-la sur MyCJ pour qu&apos;elle parte.</>}
                    {canSettings && status !== "not_configured" && (
                      <AdminForm action={cjOrderModeAction} submit="Changer" className="mt-2">
                        <input type="hidden" name="supplierId" value={s.id} />
                        <Select name="orderMode" defaultValue={cjOrderMode}>
                          <option value="off">Désactivée</option>
                          <option value="sandbox">Bac à sable CJ (tests)</option>
                          <option value="live_unpaid">Réelle, sans paiement</option>
                        </Select>
                        <Input name="confirm" placeholder="Tapez OUI pour le mode réel" className="mt-2" />
                      </AdminForm>
                    )}
                  </dd>
                </div>
              </dl>
              {canWrite && status !== "not_configured" && (
                <AdminForm action={cjTestConnectionAction} submit="Tester la connexion"><input type="hidden" name="supplierId" value={s.id} /></AdminForm>
              )}
              <p className="mt-4 text-sm text-muted">Prix d&apos;achat et stocks des produits importés : mis à jour automatiquement toutes les 6 heures (production).</p>
              {canWrite && status !== "not_configured" && (
                <AdminForm action={cjSyncNowAction} submit="Synchroniser maintenant"><input type="hidden" name="supplierId" value={s.id} /></AdminForm>
              )}
              <Link href={`/admin/fournisseurs/${s.id}/catalogue-cj`} className="mt-4 block text-sm font-semibold text-electric-600">
                Rechercher et importer des produits CJ →
              </Link>
              <Link href={`/admin/fournisseurs/${s.id}/categories-cj`} className="mt-2 block text-sm font-semibold text-electric-600">
                Catégories CJ : {cjMapped} / {cjCats} reliées à la boutique →
              </Link>
            </Panel>
          )}
          {canWrite && (
            <Panel title="Import CSV">
              <p className="mb-3 text-xs text-muted">En-tête attendu : <code>sku;titre;prix_achat;stock;disponibilite</code>. Prix d&apos;achat HT en euros. Les prix de vente ne sont modifiés que si la marge automatique est activée ; sinon une alerte est créée.</p>
              <AdminForm action={supplierCsvImportAction} submit="Importer"><input type="hidden" name="supplierId" value={s.id} /><input type="file" name="file" accept=".csv,text/csv" required className="text-sm" /></AdminForm>
            </Panel>
          )}
          {canWrite && !isCj && (
            <Panel title="Synchronisation API">
              <AdminForm action={supplierSyncAction} submit="Lancer">
                <input type="hidden" name="supplierId" value={s.id} />
                <Select name="kind" defaultValue="prices"><option value="prices">Prix</option><option value="stock">Stocks</option><option value="import">Catalogue complet</option></Select>
              </AdminForm>
            </Panel>
          )}
          <Panel title="Dernières synchronisations">
            {syncs.length === 0 && <p className="text-sm text-muted">Aucune.</p>}
            <ul className="space-y-2 text-sm">{syncs.map((y) => <li key={y.id}><strong>{y.status}</strong> · {y.kind} · {formatDate(y.createdAt, true)}<br /><span className="text-xs text-muted">{y.itemsUpdated}/{y.itemsTotal} mis à jour · {y.priceChanges} prix modifiés · {y.errorsCount} erreur(s){y.errorMessage ? ` · ${y.errorMessage}` : ""}</span></li>)}</ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
