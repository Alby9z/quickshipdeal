import Link from "next/link";
import { requireStaff } from "@/modules/auth/session";
import { AdminTitle, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/misc";
import { catalogAudit } from "@/modules/catalog/audit";
import { formatEuros as formatPrice } from "@/lib/money";

export const metadata = { title: "Audit du catalogue" };
export const dynamic = "force-dynamic";

const TONE = { bloquant: "red", important: "amber", mineur: "neutral" } as const;

export default async function CatalogAuditPage() {
  await requireStaff("product:read");
  const a = await catalogAudit();
  return (
    <>
      <AdminTitle title="Audit du catalogue" description="Contrôle automatique des fiches publiées : images, prix, marge, textes, conformité. Lecture seule." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Panel title="Produits"><p className="text-sm">{a.products.published} publiés · {a.products.draft} brouillons · {a.products.archived} archivés</p></Panel>
        <Panel title="Catégories"><p className="text-sm">{a.categories.withProducts} garnies sur {a.categories.visible} visibles</p></Panel>
        <Panel title="Prix"><p className="text-sm">de {formatPrice(a.priceRange.minCents)} à {formatPrice(a.priceRange.maxCents)} (médiane {formatPrice(a.priceRange.medianCents)})</p></Panel>
      </div>
      <Panel title="Points à corriger" className="mt-4">
        {a.issues.length === 0 ? <p className="text-sm text-muted">Aucun problème détecté.</p> : (
          <ul className="divide-y divide-line" data-testid="catalog-issues">
            {a.issues.map((i) => (
              <li key={i.key} className="py-3">
                <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[i.severity]}>{i.severity}</Badge><span className="font-semibold">{i.label}</span><span className="text-muted">: {i.count}</span></div>
                <p className="mt-1 text-xs text-muted">Exemples : {i.examples.map((s, n) => <span key={s}>{n > 0 && ", "}<Link className="underline" href={`/produit/${s}`} target="_blank">{s}</Link></span>)}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {(a.categories.empty.length > 0 || a.categories.thin.length > 0) && (
        <Panel title="Sous-catégories à étoffer" className="mt-4">
          {a.categories.empty.length > 0 && <p className="text-sm">Vides (masquées du menu) : {a.categories.empty.join(", ")}</p>}
          {a.categories.thin.length > 0 && <p className="mt-2 text-sm">Moins de 6 produits : {a.categories.thin.map((c) => `${c.slug} (${c.count})`).join(", ")}</p>}
        </Panel>
      )}
    </>
  );
}
