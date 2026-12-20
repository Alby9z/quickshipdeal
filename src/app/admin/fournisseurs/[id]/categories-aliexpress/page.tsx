import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff, hasPermission } from "@/modules/auth/session";
import { AdminTitle, Panel } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { aeImportCategoriesAction, aeSaveCategoryMappingAction } from "@/actions/admin-aliexpress";

export const metadata = { title: "Catégories AliExpress" };

/** Correspondance des catégories AliExpress avec les sous-catégories de la boutique (même mécanisme que CJ). */
export default async function AeCategories({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string }> }) {
  const user = await requireStaff("supplier:read");
  const { id } = await params;
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const s = await db.supplier.findFirst({ where: { id, deletedAt: null } });
  if (!s || s.type !== "ALIEXPRESS") notFound();
  const canWrite = hasPermission(user, "supplier:write");
  const [maps, shopCats] = await Promise.all([
    db.supplierCategoryMap.findMany({ where: { supplierId: id }, orderBy: { path: "asc" } }),
    db.category.findMany({ where: { parentId: { not: null } }, orderBy: [{ parent: { position: "asc" } }, { position: "asc" }], select: { id: true, name: true, parent: { select: { name: true } } } }),
  ]);
  const visible = maps.filter((m) => !q || m.path.toLowerCase().includes(q)).slice(0, 400);
  return (
    <>
      <AdminTitle title="Catégories AliExpress → boutique" description={`${maps.filter((m) => m.categoryId).length} correspondance(s) sur ${maps.length} catégories`} actions={<Link href={`/admin/fournisseurs/${id}`} className="text-sm text-muted">← {s.name}</Link>} />
      <div className="mt-4 grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <form className="flex gap-2" action={`/admin/fournisseurs/${id}/categories-aliexpress`}>
            <input name="q" defaultValue={q} placeholder="Filtrer (ex. maison, animaux…)" className="h-9 flex-1 rounded-lg border border-line px-3 text-sm" />
            <button className="h-9 rounded-lg bg-night-900 px-4 text-sm font-semibold text-white">Filtrer</button>
          </form>
          {maps.length === 0 ? <Panel title="Aucune catégorie importée"><p className="text-sm text-muted">Lancez l&apos;import à droite (liste officielle de l&apos;API AliExpress).</p></Panel> : (
            <AdminForm action={aeSaveCategoryMappingAction} submit="Enregistrer les correspondances">
              <input type="hidden" name="supplierId" value={id} />
              <div className="divide-y divide-line rounded-xl border border-line bg-white">
                {visible.map((m) => (
                  <div key={m.id} className="grid items-center gap-2 p-3 sm:grid-cols-[1fr_18rem]">
                    <span className={m.level === 1 ? "text-sm font-semibold" : "text-sm"}>{m.path}</span>
                    <select name={`map_${m.id}`} defaultValue={m.categoryId ?? ""} aria-label={`Catégorie boutique pour ${m.name}`} disabled={!canWrite} className="h-9 w-full rounded-lg border border-line bg-white px-2 text-sm">
                      <option value="">— Non reliée —</option>
                      {shopCats.map((c) => <option key={c.id} value={c.id}>{c.parent?.name} › {c.name}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              {visible.length === 400 && <p className="text-xs text-muted">400 premières lignes affichées : filtrez pour voir les autres.</p>}
            </AdminForm>
          )}
        </div>
        {canWrite && (
          <Panel title="Importer depuis AliExpress">
            <p className="mb-3 text-xs text-muted">Relancer l&apos;import met à jour les noms sans perdre vos correspondances. Un produit importé prend la catégorie la plus précise reliée.</p>
            <AdminForm action={aeImportCategoriesAction} submit="Importer les catégories AliExpress"><input type="hidden" name="supplierId" value={id} /></AdminForm>
          </Panel>
        )}
      </div>
    </>
  );
}
