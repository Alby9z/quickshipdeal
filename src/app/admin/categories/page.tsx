import { db } from "@/lib/db";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Panel } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import {
  Input,
  Select,
  Textarea,
  Checkbox,
  Field,
} from "@/components/ui/form";
import {
  saveCategoryAction,
  deleteCategoryAction,
} from "@/actions/admin-products";

import { saveCategoryKeywordsAction, saveCatalogSettingsAction, enrichFromCjAction, refreshCategoryImagesAction } from "@/actions/admin-catalog";
import { getSetting } from "@/modules/settings/service";
import { DEFAULT_CJ_KEYWORDS } from "@/modules/suppliers/cj-keywords";

export const metadata = { title: "Gestion des catégories" };
// La recherche CJ lancée depuis cette page continue en arrière-plan (jusqu'à 4 minutes).
export const maxDuration = 300;

type Cat = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  position: number;
  isVisible: boolean;
  imageUrl: string | null;
  seo: {
    title: string | null;
    description: string | null;
  } | null;
  _count: { primaryProducts: number };
};

function getDescendantIds(id: string, all: Cat[]): Set<string> {
  const descendants = new Set<string>();
  const queue = [id];

  while (queue.length > 0) {
    const currentId = queue.shift()!;

    for (const category of all) {
      if (category.parentId === currentId && !descendants.has(category.id)) {
        descendants.add(category.id);
        queue.push(category.id);
      }
    }
  }

  return descendants;
}

function getCategoryLabel(category: Cat, all: Cat[]): string {
  const ancestors: string[] = [];
  let current = category;

  while (current.parentId) {
    const parent = all.find((item) => item.id === current.parentId);
    if (!parent) break;

    ancestors.unshift(parent.name);
    current = parent;
  }

  return [...ancestors, category.name].join(" / ");
}

function CategoryFields({
  c,
  all,
}: {
  c?: Cat;
  all: Cat[];
}) {
  const excluded = c
    ? getDescendantIds(c.id, all)
    : new Set<string>();

  if (c) excluded.add(c.id);

  const availableParents = all.filter(
    (category) => !excluded.has(category.id),
  );

  return (
    <div className="space-y-5">
      {c && <input type="hidden" name="id" value={c.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom de la catégorie *">
          <Input
            name="name"
            defaultValue={c?.name}
            placeholder="Ex : Maison et décoration"
            required
          />
        </Field>

        <Field label="Identifiant URL (slug)">
          <Input
            name="slug"
            defaultValue={c?.slug}
            placeholder="maison-decoration"
          />
        </Field>
      </div>

      <Field label="Catégorie parente">
        <Select
          name="parentId"
          defaultValue={c?.parentId ?? ""}
        >
          <option value="">Aucune — catégorie principale</option>
          {availableParents.map((category) => (
            <option key={category.id} value={category.id}>
              {getCategoryLabel(category, all)}
            </option>
          ))}
        </Select>
        <p className="mt-1 text-xs text-muted">
          Choisis une catégorie parente pour créer une sous-catégorie.
        </p>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ordre d'affichage">
          <Input
            name="position"
            type="number"
            defaultValue={c?.position ?? 0}
          />
        </Field>

        <Field label="Image (URL HTTPS)">
          <Input
            name="imageUrl"
            defaultValue={c?.imageUrl ?? ""}
            placeholder="https://..."
          />
        </Field>
      </div>

      <Field label="Description">
        <Textarea
          name="description"
          defaultValue={c?.description ?? ""}
          placeholder="Présente cette catégorie à tes clients..."
          className="min-h-24"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Titre SEO">
          <Input
            name="seoTitle"
            defaultValue={c?.seo?.title ?? ""}
            placeholder="Titre pour Google"
          />
        </Field>

        <Field label="Meta description">
          <Input
            name="seoDescription"
            defaultValue={c?.seo?.description ?? ""}
            placeholder="Description pour les moteurs de recherche"
          />
        </Field>
      </div>

      <div className="rounded-xl border border-line bg-gray-50 p-3">
        <Checkbox
          name="isVisible"
          label="Afficher cette catégorie dans la boutique"
          defaultChecked={c?.isVisible ?? true}
        />
      </div>
    </div>
  );
}

export default async function Categories() {
  await requireStaff("category:write");

  const all: Cat[] = await db.category.findMany({
    orderBy: [
      { parentId: "asc" },
      { position: "asc" },
      { name: "asc" },
    ],
    include: {
      seo: {
        select: {
          title: true,
          description: true,
        },
      },
      _count: {
        select: {
          primaryProducts: true,
        },
      },
    },
  });

  const catalog = await getSetting("catalog");
  const published = await db.product.groupBy({ by: ["primaryCategoryId"], where: { status: "PUBLISHED", deletedAt: null }, _count: true });
  const publishedBy = new Map(published.map((r) => [r.primaryCategoryId, r._count]));

  const roots = all.filter((category) => !category.parentId);

  const childrenOf = (id: string) =>
    all.filter((category) => category.parentId === id);

  const visibleCount = all.filter((category) => category.isVisible).length;
  const hiddenCount = all.length - visibleCount;
  const productCount = all.reduce(
    (total, category) => total + category._count.primaryProducts,
    0,
  );

  const Item = ({
    c,
    depth,
  }: {
    c: Cat;
    depth: number;
  }) => {
    const children = childrenOf(c.id);

    return (
      <div
        className="space-y-2"
        style={{ marginLeft: depth > 0 ? 24 : 0 }}
      >
        <details className="group overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 transition hover:bg-gray-50">
            <div className="flex min-w-0 items-center gap-3">
              {c.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.imageUrl} alt="" className="size-9 shrink-0 rounded-lg border border-line object-cover" loading="lazy" />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-sm font-semibold">
                  {depth === 0 ? "▦" : "↳"}
                </span>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-gray-900">
                    {c.name}
                  </span>

                  {!c.isVisible && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                      Masquée
                    </span>
                  )}
                </div>

                <p className="mt-1 truncate text-xs text-muted">
                  /{c.slug} · {c._count.primaryProducts} produit(s), dont {publishedBy.get(c.id) ?? 0} en ligne
                  {children.length > 0 &&
                    ` · ${children.length} sous-catégorie(s)`}
                </p>
              </div>
            </div>

            <span className="shrink-0 text-xs text-muted transition group-open:rotate-180">
              ▼
            </span>
          </summary>

          <div className="space-y-4 border-t border-line bg-gray-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                Modifier la catégorie
              </h3>
              <span className="text-xs text-muted">
                Niveau {depth + 1}
              </span>
            </div>

            <AdminForm
              action={saveCategoryAction}
              submit="Enregistrer les modifications"
            >
              <CategoryFields c={c} all={all} />
            </AdminForm>

            {depth > 0 && (
              <div className="space-y-3 border-t border-line pt-3">
                <h3 className="text-sm font-semibold">Produits CJ pour cette sous-catégorie</h3>
                <AdminForm action={saveCategoryKeywordsAction} submit="Enregistrer les mots-clés" variant="outline">
                  <input type="hidden" name="slug" value={c.slug} />
                  <Field label="Mots-clés de recherche CJ (en anglais, séparés par des virgules)" hint={`Vide = mots-clés proposés : ${(DEFAULT_CJ_KEYWORDS[c.slug] ?? []).join(", ") || "aucun"}`}>
                    <Textarea name="keywords" rows={2} defaultValue={(catalog.cjKeywords[c.slug] ?? []).join(", ")} />
                  </Field>
                </AdminForm>
                <AdminForm action={enrichFromCjAction} submit="Rechercher des produits chez CJ">
                  <input type="hidden" name="slug" value={c.slug} />
                  <p className="text-xs text-muted">
                    Objectif : {catalog.targetPerCategory} produits. Les produits retenus (stock, photos, marge positive transport compris) arrivent en brouillon, à relire avant publication. Aucune commande n&apos;est passée chez CJ.
                  </p>
                </AdminForm>
              </div>
            )}

            <div className="border-t border-line pt-3">
              <AdminForm
                action={deleteCategoryAction}
                submit="Supprimer cette catégorie"
                variant="outline"
                confirm="Confirmer la suppression de cette catégorie ?"
              >
                <input type="hidden" name="id" value={c.id} />
              </AdminForm>
            </div>
          </div>
        </details>

        {children.length > 0 && (
          <div className="space-y-2 border-l-2 border-gray-200 pl-3">
            {children.map((child) => (
              <Item
                key={child.id}
                c={child}
                depth={depth + 1}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <AdminTitle
        title="Gestion du catalogue"
        description="Organise les univers, catégories et sous-catégories de QuickShipDeals."
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold">Enrichissement depuis CJdropshipping</h2>
          <AdminForm action={saveCatalogSettingsAction} submit="Enregistrer" variant="outline">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Produits visés par sous-catégorie"><Input name="targetPerCategory" type="number" min={1} max={100} defaultValue={catalog.targetPerCategory} /></Field>
              <Field label="Prix d'achat CJ min. (USD)"><Input name="minCostUsd" inputMode="decimal" defaultValue={catalog.minCostUsd} /></Field>
              <Field label="Prix d'achat CJ max. (USD)"><Input name="maxCostUsd" inputMode="decimal" defaultValue={catalog.maxCostUsd} /></Field>
            </div>
          </AdminForm>
          <div className="mt-3">
            <AdminForm action={enrichFromCjAction} submit="Compléter toutes les sous-catégories">
              <p className="text-xs text-muted">Recherche pendant 4 minutes environ, en commençant par les sous-catégories les moins fournies. Relancez autant que nécessaire.</p>
            </AdminForm>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold">Vignettes du menu Boutique</h2>
          <p className="mb-3 text-xs text-muted">
            Chaque catégorie sans image prend la photo d&apos;un de ses produits en ligne (mis en avant, puis meilleures ventes). Une image saisie à la main n&apos;est jamais remplacée.
          </p>
          <AdminForm action={refreshCategoryImagesAction} submit="Recalculer les vignettes" variant="outline">
            <span />
          </AdminForm>
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-white p-4">
          <p className="text-xs text-muted">Catégories totales</p>
          <p className="mt-1 text-2xl font-bold">{all.length}</p>
        </div>

        <div className="rounded-xl border border-line bg-white p-4">
          <p className="text-xs text-muted">Catégories visibles</p>
          <p className="mt-1 text-2xl font-bold">{visibleCount}</p>
        </div>

        <div className="rounded-xl border border-line bg-white p-4">
          <p className="text-xs text-muted">Produits associés</p>
          <p className="mt-1 text-2xl font-bold">{productCount}</p>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_420px]">
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">
                Arborescence du catalogue
              </h2>
              <p className="mt-1 text-xs text-muted">
                Déplie une catégorie pour la modifier et gérer ses sous-catégories.
              </p>
            </div>

            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-muted">
              {roots.length} univers principal(aux)
            </span>
          </div>

          {all.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
              <p className="font-semibold">Ton catalogue est vide</p>
              <p className="mt-2 text-sm text-muted">
                Crée ton premier univers avec le formulaire.
              </p>
            </div>
          ) : roots.length === 0 ? (
            <div className="rounded-xl border border-line bg-white p-5 text-sm text-muted">
              Aucune catégorie principale trouvée.
            </div>
          ) : (
            roots.map((category) => (
              <Item
                key={category.id}
                c={category}
                depth={0}
              />
            ))
          )}

          {hiddenCount > 0 && (
            <p className="text-xs text-muted">
              {hiddenCount} catégorie(s) masquée(s) dans la boutique.
            </p>
          )}
        </section>

        <div className="xl:sticky xl:top-4">
          <Panel title="Nouvelle catégorie">
            <p className="mb-4 text-sm text-muted">
              Crée un nouvel univers principal ou rattache-le à une catégorie
              existante pour créer un sous-menu.
            </p>

            <AdminForm
              action={saveCategoryAction}
              submit="Créer la catégorie"
            >
              <CategoryFields all={all} />
            </AdminForm>
          </Panel>
        </div>
      </div>
    </>
  );
}
