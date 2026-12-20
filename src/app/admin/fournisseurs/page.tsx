import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff, hasPermission } from "@/modules/auth/session";
import { AdminTitle, Panel, Table, Td } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { SupplierFields } from "@/components/admin/supplier-fields";
import { Badge } from "@/components/ui/misc";
import { adapterStatus } from "@/modules/suppliers/service";
import { saveSupplierAction } from "@/actions/admin-ops";
import { aeSetupAction, supplierToggleAction } from "@/actions/admin-aliexpress";
import { cjTokenInfo } from "@/integrations/cj/client";
import { aliexpressTokenInfo } from "@/integrations/aliexpress/client";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Fournisseurs" };
const STATUS = { manual: ["Manuel", "neutral"], configured: ["API configurée", "green"], not_configured: ["API non configurée", "amber"] } as const;
const SYNC_TONE = { SUCCESS: "green", RUNNING: "electric", PARTIAL: "amber", FAILED: "red", QUEUED: "neutral" } as const;
const TYPE_LABEL: Record<string, string> = { CJDROPSHIPPING: "CJdropshipping", ALIEXPRESS: "AliExpress Dropshipping", BIGBUY: "BigBuy", MANUAL: "Manuel", OTHER_API: "Autre API" };

/**
 * Espace fournisseurs : chaque fournisseur dropshipping avec son état de connexion API, son activation
 * (indépendante des autres), ses produits par statut, sa dernière synchronisation et ses erreurs récentes.
 */
export default async function Suppliers() {
  const user = await requireStaff("supplier:read");
  const canWrite = hasPermission(user, "supplier:write");
  const since = new Date(Date.now() - 24 * 3600_000);
  const [rows, byStatus, failures, cjToken, aeToken] = await Promise.all([
    db.supplier.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, include: { _count: { select: { catalogProducts: true, products: true } }, syncs: { orderBy: { createdAt: "desc" }, take: 1 } } }),
    db.product.groupBy({ by: ["supplierId", "status"], where: { deletedAt: null, supplierId: { not: null } }, _count: { _all: true } }),
    db.supplierSync.groupBy({ by: ["supplierId"], where: { createdAt: { gt: since }, status: { in: ["FAILED", "PARTIAL"] } }, _count: { _all: true } }),
    cjTokenInfo(),
    aliexpressTokenInfo(),
  ]);
  const count = (id: string, status: string) => byStatus.find((b) => b.supplierId === id && b.status === status)?._count._all ?? 0;
  const failed = (id: string) => failures.find((f) => f.supplierId === id)?._count._all ?? 0;
  const apiRows = rows.filter((s) => s.type === "CJDROPSHIPPING" || s.type === "ALIEXPRESS");
  const hasAe = rows.some((s) => s.type === "ALIEXPRESS");
  const connection = (type: string) => {
    if (adapterStatus(type as never) === "not_configured") return { label: "Clés API absentes", tone: "red" as const };
    const t = type === "CJDROPSHIPPING" ? cjToken : type === "ALIEXPRESS" ? aeToken : null;
    if (!t) return { label: type === "ALIEXPRESS" ? "Compte à autoriser" : "Jamais vérifiée", tone: "amber" as const };
    if (t.accessTokenExpiresAt.getTime() < Date.now()) return { label: "Autorisation expirée", tone: "red" as const };
    return { label: `Connectée (jusqu'au ${formatDate(t.accessTokenExpiresAt)})`, tone: "green" as const };
  };

  return (
    <>
      <AdminTitle title="Fournisseurs" description="Deux fournisseurs dropshipping indépendants, un seul moteur de prix : chaque fournisseur s'active ou se désactive sans toucher à l'autre." />

      <div className="grid gap-4 lg:grid-cols-2">
        {apiRows.map((s) => {
          const c = connection(s.type);
          const last = s.syncs[0];
          return (
            <Panel key={s.id} title={s.name}>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted">Fournisseur</dt><dd>{TYPE_LABEL[s.type]}</dd>
                <dt className="text-muted">Connexion API</dt><dd><Badge tone={c.tone}>{c.label}</Badge></dd>
                <dt className="text-muted">Statut</dt><dd><Badge tone={s.isEnabled ? "green" : "neutral"}>{s.isEnabled ? "Actif" : "Désactivé"}</Badge></dd>
                <dt className="text-muted">Produits</dt><dd>{count(s.id, "PUBLISHED")} en ligne · {count(s.id, "DRAFT")} brouillons</dd>
                <dt className="text-muted">Règle de marge</dt><dd>{s.marginRuleType === "percent" ? `+${s.marginRuleValue / 100} % sur le coût` : s.marginRuleType === "fixed" ? `+${(s.marginRuleValue / 100).toFixed(2)} €` : "Règle de CJ (référence)"}</dd>
                <dt className="text-muted">Dernière synchro</dt>
                <dd>{last ? <><Badge tone={SYNC_TONE[last.status]}>{last.status}</Badge> {formatDate(last.createdAt, true)}</> : "Aucune"}</dd>
                <dt className="text-muted">Erreurs (24 h)</dt><dd>{failed(s.id) ? <Badge tone="red">{failed(s.id)} synchro(s) en erreur</Badge> : "Aucune"}</dd>
              </dl>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Link href={`/admin/fournisseurs/${s.id}`} className="text-sm font-semibold text-electric-600">Ouvrir la fiche →</Link>
                {canWrite && (
                  <AdminForm action={supplierToggleAction} submit={s.isEnabled ? "Désactiver" : "Activer"} variant={s.isEnabled ? "outline" : "primary"} inline confirm={s.isEnabled ? `Désactiver ${s.name} ? Ses synchronisations et imports s'arrêtent ; l'autre fournisseur n'est pas concerné.` : undefined}>
                    <input type="hidden" name="supplierId" value={s.id} />
                    <input type="hidden" name="enable" value={s.isEnabled ? "0" : "1"} />
                  </AdminForm>
                )}
              </div>
            </Panel>
          );
        })}
        {canWrite && !hasAe && (
          <Panel title="Ajouter AliExpress (deuxième fournisseur)">
            <p className="mb-3 text-sm text-muted">Crée la fiche AliExpress désactivée, avec la règle de marge de CJ recopiée (même moteur de prix). Il faudra ensuite renseigner les clés API et autoriser le compte AliExpress.</p>
            <AdminForm action={aeSetupAction} submit="Créer la fiche AliExpress" />
          </Panel>
        )}
      </div>

      <Panel title="Tous les fournisseurs" className="mt-6">
        <Table head={["Fournisseur", "Intégration", "Actif", "Produits liés", "Références", "Dernière synchro"]} empty={rows.length === 0}>
          {rows.map((s) => {
            const [l, t] = STATUS[adapterStatus(s.type)];
            return (
              <tr key={s.id}>
                <Td><Link href={`/admin/fournisseurs/${s.id}`} className="font-semibold hover:text-electric-600">{s.name}</Link><span className="block text-xs text-muted">{TYPE_LABEL[s.type]}</span></Td>
                <Td><Badge tone={t}>{l}</Badge></Td>
                <Td>{s.isEnabled ? "Oui" : "Non"}</Td>
                <Td>{s._count.catalogProducts}</Td><Td>{s._count.products}</Td>
                <Td>{s.syncs[0] ? `${formatDate(s.syncs[0].createdAt, true)} · ${s.syncs[0].status}` : "—"}</Td>
              </tr>
            );
          })}
        </Table>
      </Panel>
      {canWrite && <Panel title="Ajouter un fournisseur" className="mt-6"><AdminForm action={saveSupplierAction} submit="Créer le fournisseur"><SupplierFields /></AdminForm></Panel>}
    </>
  );
}
