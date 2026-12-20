import Link from "next/link";
import { Trash2, RotateCcw } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Table, Td, Pager, SearchBar } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { auditPurgeAction, auditRestoreAction, auditTrashAction, auditTrashFilteredAction } from "@/actions/admin-audit";
import { isProtectedAction, journalWhere } from "@/modules/audit/trash";
import { formatDate, cn } from "@/lib/utils";
import type { Prisma } from "@prisma/client";

export const metadata = { title: "Journal d'audit" };
const PER = 50;

export default async function Audit({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; origine?: string; vue?: string }> }) {
  const user = await requireStaff("audit:read");
  // La corbeille (masquer, restaurer, supprimer) est réservée aux super administrateurs.
  const canManage = user.permissions.has("user:write");
  const sp = await searchParams;
  const trashView = sp.vue === "corbeille";
  const page = Math.max(1, Number(sp.page) || 1);
  // Filtre d'origine : les contrôles automatiques (synchro CJ, marges) représentent l'essentiel des lignes
  // et noient les actions faites par une personne.
  const origin = sp.origine === "humain" || sp.origine === "systeme" ? sp.origine : "";
  const filtered = Boolean(sp.q) || origin !== "";
  const where: Prisma.AuditLogWhereInput = { AND: [journalWhere(sp.q, origin), { deletedAt: trashView ? { not: null } : null }] };
  const [rows, total, trashCount] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: trashView ? { deletedAt: "desc" } : { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { actor: { select: { name: true, email: true } } } }),
    db.auditLog.count({ where }),
    db.auditLog.count({ where: { deletedAt: { not: null } } }),
  ]);
  const head = ["Date", "Auteur", "Action", "Élément", "Détails", ...(trashView ? ["Mise à la corbeille"] : []), ...(canManage ? [""] : [])];
  const tab = (active: boolean) => cn("rounded-xl px-4 py-2 text-sm font-semibold", active ? "bg-night-900 text-white" : "border border-line bg-white hover:bg-surface");

  return (
    <>
      <AdminTitle title="Journal d'audit" description="Toutes les actions sensibles (prix, statuts, remboursements, rôles, RGPD)." />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Vues du journal">
        <Link href="/admin/audit" className={tab(!trashView)}>Journal</Link>
        <Link href="/admin/audit?vue=corbeille" className={tab(trashView)}>
          <Trash2 className="mr-1 inline h-4 w-4 align-[-2px]" aria-hidden />Corbeille ({trashCount.toLocaleString("fr-FR")})
        </Link>
      </nav>
      {trashView && (
        <p className="mb-3 text-sm text-muted">
          Les lignes de la corbeille sont masquées du journal mais toujours en base : vous pouvez les restaurer à tout moment.
          Les lignes utilisées par le site (imports CJ, marges, newsletter) et les traces de la corbeille ne peuvent pas être supprimées définitivement.
        </p>
      )}
      <SearchBar
        placeholder="Action, type ou identifiant"
        defaultValue={sp.q}
        extra={
          <>
            {trashView && <input type="hidden" name="vue" value="corbeille" />}
            <select name="origine" defaultValue={origin} className="h-10 rounded-xl border border-line bg-white px-3 text-sm" aria-label="Origine">
              <option value="">Toutes les origines</option>
              <option value="humain">Actions d&apos;un administrateur</option>
              <option value="systeme">Tâches automatiques</option>
            </select>
          </>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <p className="text-xs text-muted">{total.toLocaleString("fr-FR")} ligne(s)</p>
        {canManage && !trashView && filtered && total > 0 && (
          <AdminForm
            action={auditTrashFilteredAction}
            inline
            variant="outline"
            submit={<><Trash2 aria-hidden />Mettre ces {total.toLocaleString("fr-FR")} lignes à la corbeille</>}
            confirm={`Mettre les ${total} lignes de ce filtre à la corbeille ? Elles seront masquées du journal et restaurables depuis la corbeille.`}
          >
            <input type="hidden" name="q" value={sp.q ?? ""} />
            <input type="hidden" name="origine" value={origin} />
          </AdminForm>
        )}
        {canManage && trashView && trashCount > 0 && (
          <>
            <AdminForm action={auditRestoreAction} inline variant="outline" submit={<><RotateCcw aria-hidden />Tout restaurer</>} confirm={`Restaurer les ${trashCount} lignes de la corbeille dans le journal ?`} />
            <AdminForm
              action={auditPurgeAction}
              inline
              variant="danger"
              submit="Vider la corbeille"
              confirm="Supprimer DÉFINITIVEMENT toutes les lignes de la corbeille ? Cette action est irréversible (les lignes protégées resteront dans la corbeille)."
            />
          </>
        )}
      </div>
      <Table head={head} empty={rows.length === 0}>
        {rows.map((a) => {
          const locked = isProtectedAction(a.action);
          return (
            <tr key={a.id}>
              <Td className="whitespace-nowrap">{formatDate(a.createdAt, true)}</Td>
              <Td>{a.actor?.name ?? "Système"}<p className="text-xs text-muted">{a.actor?.email}</p></Td>
              <Td className="font-mono text-xs">{a.action}</Td>
              <Td className="text-xs">{a.entityType}{a.entityId ? ` · ${a.entityId}` : ""}</Td>
              <Td>{a.changes ? <details><summary className="cursor-pointer text-xs text-electric-600">voir</summary><pre className="max-w-md overflow-x-auto text-[11px]">{JSON.stringify(a.changes, null, 2)}</pre></details> : ""}</Td>
              {trashView && <Td className="whitespace-nowrap text-xs">{a.deletedAt ? formatDate(a.deletedAt, true) : ""}</Td>}
              {canManage && (
                <Td className="whitespace-nowrap">
                  {trashView ? (
                    <div className="flex flex-wrap items-start gap-2">
                      <AdminForm action={auditRestoreAction} inline variant="outline" submit={<RotateCcw aria-hidden />} submitLabel="Restaurer dans le journal">
                        <input type="hidden" name="id" value={a.id} />
                      </AdminForm>
                      {locked ? (
                        <span className="self-center text-[11px] text-muted" title="Ligne utilisée par le site : suppression définitive impossible">Protégée</span>
                      ) : (
                        <AdminForm action={auditPurgeAction} inline variant="danger" submit="Supprimer" submitLabel="Supprimer définitivement" confirm="Supprimer définitivement cette ligne du journal ? Cette action est irréversible.">
                          <input type="hidden" name="id" value={a.id} />
                        </AdminForm>
                      )}
                    </div>
                  ) : (
                    <AdminForm action={auditTrashAction} inline variant="outline" submit={<Trash2 aria-hidden />} submitLabel="Mettre à la corbeille">
                      <input type="hidden" name="id" value={a.id} />
                    </AdminForm>
                  )}
                </Td>
              )}
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pages={Math.ceil(total / PER)} base={`/admin/audit?q=${encodeURIComponent(sp.q ?? "")}&origine=${origin}${trashView ? "&vue=corbeille" : ""}`} />
    </>
  );
}
