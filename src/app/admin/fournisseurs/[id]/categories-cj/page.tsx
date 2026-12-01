import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff, hasPermission } from "@/modules/auth/session";
import { AdminTitle, Panel } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Alert } from "@/components/ui/misc";
import { cjApplyCategorySuggestionsAction, cjImportCategoriesAction, cjSaveCategoryMappingAction } from "@/actions/admin-ops";

export const metadata = { title: "Catégories CJ" };

/**
 * Correspondance des catégories CJ avec les sous-catégories de la boutique.
 * On relie le 2e niveau CJ (≈ 150 lignes) ; le 3e niveau peut affiner au besoin.
 * Un produit importé prend la catégorie du 3e niveau, sinon du 2e, sinon du 1er.
 */
export default async function CjCategories({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; groupe?: string }> }) {
  const user = await requireStaff("supplier:read");
  const { id } = await params;
  const { q = "", groupe } = await searchParams;
  const s = await db.supplier.findFirst({ where: { id, deletedAt: null } });
  if (!s || s.type !== "CJDROPSHIPPING") notFound();
  const canWrite = hasPermission(user, "supplier:write");

  const [maps, shopCats] = await Promise.all([
    db.supplierCategoryMap.findMany({ where: { supplierId: id }, orderBy: { path: "asc" } }),
    db.category.findMany({ where: { parentId: { not: null } }, orderBy: [{ parent: { position: "asc" } }, { position: "asc" }], select: { id: true, name: true, parent: { select: { name: true } } } }),
  ]);
  const level1 = maps.filter((m) => m.level === 1);
  const childrenOf = (ext: string) => maps.filter((m) => m.parentExternalId === ext);
  const needle = q.trim().toLowerCase();
  const visible1 = level1.filter((g) => (!groupe || g.externalId === groupe) && (!needle || maps.some((m) => m.path.toLowerCase().startsWith(g.path.toLowerCase()) && m.path.toLowerCase().includes(needle))));
  const mapped = maps.filter((m) => m.categoryId).length;

  const select = (mapId: string, value: string | null, label: string) => (
    <select name={`map_${mapId}`} defaultValue={value ?? ""} aria-label={`Catégorie boutique pour ${label}`} disabled={!canWrite} className="h-9 w-full rounded-lg border border-line bg-white px-2 text-sm">
      <option value="">— Non reliée —</option>
      {shopCats.map((c) => <option key={c.id} value={c.id}>{c.parent?.name} › {c.name}</option>)}
    </select>
  );

  return (
    <>
      <AdminTitle title="Catégories CJ → boutique" description={`${mapped} correspondance(s) sur ${maps.length} catégories CJ`} actions={<Link href={`/admin/fournisseurs/${id}`} className="text-sm text-muted">← {s.name}</Link>} />
      {shopCats.length === 0 && <Alert tone="warning" title="Aucune sous-catégorie boutique">Créez d&apos;abord l&apos;arborescence de la boutique (Administration › Catégories).</Alert>}
      <div className="mt-4 grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {maps.length === 0 ? (
            <Panel title="Aucune catégorie CJ importée"><p className="text-sm text-muted">Lancez l&apos;import à droite : la liste vient directement de l&apos;API CJ.</p></Panel>
          ) : (
            <>
              <form className="flex flex-wrap gap-2" action={`/admin/fournisseurs/${id}/categories-cj`}>
                <input name="q" defaultValue={q} placeholder="Filtrer (ex. Dog, Kitchen…)" className="h-9 flex-1 rounded-lg border border-line px-3 text-sm" />
                <button className="h-9 rounded-lg bg-night-900 px-4 text-sm font-semibold text-white">Filtrer</button>
              </form>
              <AdminForm action={cjSaveCategoryMappingAction} submit="Enregistrer les correspondances">
                <input type="hidden" name="supplierId" value={id} />
                {visible1.map((g) => (
                  <details key={g.id} open={Boolean(needle || groupe)} className="rounded-xl border border-line bg-white">
                    <summary className="flex cursor-pointer items-center justify-between gap-3 p-3 text-sm font-semibold">
                      <span>{g.name}</span>
                      <span className="text-xs font-normal text-muted">{childrenOf(g.externalId).length} groupes</span>
                    </summary>
                    <div className="divide-y divide-line border-t border-line">
                      <div className="grid items-center gap-2 bg-surface/60 p-3 sm:grid-cols-[1fr_18rem]">
                        <span className="text-sm font-medium">Par défaut pour tout « {g.name} »</span>
                        {select(g.id, g.categoryId, g.name)}
                      </div>
                      {childrenOf(g.externalId)
                        .filter((m) => !needle || m.path.toLowerCase().includes(needle) || childrenOf(m.externalId).some((t) => t.path.toLowerCase().includes(needle)))
                        .map((m) => (
                          <div key={m.id} className="p-3">
                            <div className="grid items-center gap-2 sm:grid-cols-[1fr_18rem]">
                              <span className="text-sm">{m.name}</span>
                              {select(m.id, m.categoryId, m.name)}
                            </div>
                            <details className="mt-1">
                              <summary className="cursor-pointer text-xs text-muted">Affiner par sous-catégorie CJ ({childrenOf(m.externalId).length})</summary>
                              <div className="mt-2 space-y-1 pl-4">
                                {childrenOf(m.externalId).map((t) => (
                                  <div key={t.id} className="grid items-center gap-2 sm:grid-cols-[1fr_18rem]">
                                    <span className="text-xs text-muted">{t.name}</span>
                                    {select(t.id, t.categoryId, t.name)}
                                  </div>
                                ))}
                              </div>
                            </details>
                          </div>
                        ))}
                    </div>
                  </details>
                ))}
              </AdminForm>
            </>
          )}
        </div>
        {canWrite && (
          <div className="space-y-4">
            <Panel title="Importer depuis CJ">
              <p className="mb-3 text-xs text-muted">Lit l&apos;arbre officiel des catégories CJ (3 niveaux). Relancer l&apos;import met à jour les noms sans perdre vos correspondances.</p>
              <AdminForm action={cjImportCategoriesAction} submit="Importer les catégories CJ"><input type="hidden" name="supplierId" value={id} /></AdminForm>
            </Panel>
            {maps.length > 0 && (
              <Panel title="Correspondances proposées">
                <p className="mb-3 text-xs text-muted">Relie automatiquement les catégories CJ qui correspondent clairement à vos univers (animaux, maison, beauté, mode, high-tech…). Seules les lignes « Non reliée » sont remplies : vos choix ne sont jamais écrasés, et tout reste modifiable. Vêtements, chaussures et pièces détachées restent non reliés.</p>
                <AdminForm action={cjApplyCategorySuggestionsAction} submit="Appliquer les correspondances proposées"><input type="hidden" name="supplierId" value={id} /></AdminForm>
              </Panel>
            )}
          </div>
        )}
      </div>
    </>
  );
}
