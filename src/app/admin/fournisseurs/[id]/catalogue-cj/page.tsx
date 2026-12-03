/* eslint-disable @next/next/no-img-element -- Images distantes du catalogue CJ */
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff, hasPermission } from "@/modules/auth/session";
import { AdminTitle, Panel } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { cjImportProductsAction, cjRateAction, cjRateAutoAction } from "@/actions/admin-ops";
import { searchCjProducts, type CjProductSummary } from "@/integrations/cj/catalog";
import { CjApiError, cjConfigured } from "@/integrations/cj/client";
import { getSetting } from "@/modules/settings/service";
import { applicableVatBps, priceFromMarginRule } from "@/modules/pricing/pricing";
import { usdToEurCents } from "@/modules/suppliers/cj-import";
import { formatEuros } from "@/lib/money";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Catalogue CJ" };
export const dynamic = "force-dynamic";

const usd = (c: number | null) => (c == null ? "—" : `${(c / 100).toFixed(2)} $`);

/** Recherche dans le catalogue CJ et import des produits en brouillon. */
export default async function CjCatalogue({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; cat?: string; page?: string }> }) {
  const user = await requireStaff("supplier:read");
  const { id } = await params;
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const cat = sp.cat?.trim() ?? "";
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const s = await db.supplier.findFirst({ where: { id, deletedAt: null } });
  if (!s || s.type !== "CJDROPSHIPPING") notFound();
  const canImport = hasPermission(user, "product:write");

  const [cj, tax, leaves] = await Promise.all([
    getSetting("cj"),
    getSetting("tax"),
    db.supplierCategoryMap.findMany({ where: { supplierId: id, level: 3 }, orderBy: { path: "asc" }, select: { externalId: true, path: true, categoryId: true } }),
  ]);

  let results: { items: CjProductSummary[]; totalPages: number; total: number } | null = null;
  let error: string | null = null;
  if ((q || cat) && cjConfigured()) {
    try {
      results = await searchCjProducts({ keyWord: q || undefined, categoryId: cat || undefined, page, size: 20 });
    } catch (e) {
      error = e instanceof CjApiError ? `${e.message}${e.code ? ` (code ${e.code})` : ""}` : (e as Error).message;
    }
  }
  const imported = new Set(
    results
      ? (await db.supplierProduct.findMany({ where: { supplierId: id, externalProductId: { in: results.items.map((i) => i.pid) }, productId: { not: null } }, select: { externalProductId: true } })).map((r) => r.externalProductId)
      : [],
  );
  const vat = applicableVatBps(tax.defaultVatRateBps, tax.vatMode);
  const estimate = (p: CjProductSummary) => {
    if (p.priceUsdCents == null || !cj.usdToEurRate) return null;
    const cost = usdToEurCents(p.priceUsdCents, cj.usdToEurRate);
    return { cost, price: priceFromMarginRule(cost, { type: s.marginRuleType, value: s.marginRuleValue }, vat) };
  };
  const link = (p: number) => `/admin/fournisseurs/${id}/catalogue-cj?${new URLSearchParams({ ...(q ? { q } : {}), ...(cat ? { cat } : {}), page: String(p) })}`;

  return (
    <>
      <AdminTitle title="Catalogue CJ" description="Recherchez dans le catalogue CJdropshipping et importez des produits en brouillon." actions={<Link href={`/admin/fournisseurs/${id}`} className="text-sm text-muted">← {s.name}</Link>} />
      {!cjConfigured() && <Alert tone="warning" title="CJ non configuré">Renseignez CJ_API_KEY dans les variables d&apos;environnement.</Alert>}
      {!cj.usdToEurRate && <Alert tone="warning" title="Taux de conversion manquant">Les prix CJ sont en dollars. Saisissez le taux USD → EUR à droite avant d&apos;importer.</Alert>}
      {s.marginRuleType === "none" && <Alert tone="warning" title="Règle de marge manquante">Définissez la règle de marge sur la <Link href={`/admin/fournisseurs/${id}`} className="underline">fiche fournisseur</Link> : elle calcule le prix de vente des produits importés.</Alert>}
      <div className="mt-4 grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <form className="grid gap-2 sm:grid-cols-[1fr_16rem_auto]" action={`/admin/fournisseurs/${id}/catalogue-cj`}>
            <input name="q" defaultValue={q} placeholder="Mot-clé en anglais (ex. dog bed, led lamp…)" className="h-10 rounded-lg border border-line px-3 text-sm" />
            <select name="cat" defaultValue={cat} className="h-10 rounded-lg border border-line px-2 text-sm" aria-label="Catégorie CJ">
              <option value="">Toutes les catégories CJ</option>
              {leaves.map((l) => <option key={l.externalId} value={l.externalId}>{l.categoryId ? "✓ " : ""}{l.path}</option>)}
            </select>
            <button className="h-10 rounded-lg bg-night-900 px-4 text-sm font-semibold text-white">Rechercher</button>
          </form>
          {leaves.length === 0 && <p className="text-xs text-muted">Astuce : importez les <Link href={`/admin/fournisseurs/${id}/categories-cj`} className="underline">catégories CJ</Link> pour filtrer par catégorie. ✓ = reliée à la boutique.</p>}
          {error && <Alert tone="error" title="Recherche CJ impossible">{error}</Alert>}
          {results && (
            <AdminForm action={cjImportProductsAction} submit="Importer la sélection en brouillon">
              <input type="hidden" name="supplierId" value={id} />
              <p className="text-sm text-muted">{results.total} résultat(s) · page {page}/{results.totalPages} · 10 produits maximum par import</p>
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {results.items.map((p) => {
                  const est = estimate(p);
                  const done = imported.has(p.pid);
                  return (
                    <label key={p.pid} className={`flex gap-3 rounded-xl border bg-white p-3 ${done ? "border-emerald-300 opacity-70" : "border-line"}`}>
                      {canImport && !done && <input type="checkbox" name="pid" value={p.pid} className="mt-1 size-4 shrink-0" />}
                      {p.image ? <img src={p.image} alt="" loading="lazy" className="size-20 shrink-0 rounded-lg bg-surface object-cover" /> : <span className="size-20 shrink-0 rounded-lg bg-surface" />}
                      <span className="min-w-0 text-xs">
                        <span className="line-clamp-2 text-sm font-semibold text-night-900">{p.name}</span>
                        <span className="mt-1 block font-mono text-muted">{p.sku}</span>
                        <span className="mt-1 block">Prix CJ : {usd(p.priceUsdCents)}{est ? ` ≈ ${formatEuros(est.cost)} HT` : ""}</span>
                        {est?.price != null && <span className="block">Prix de vente calculé : <strong>{formatEuros(est.price)}</strong></span>}
                        <span className="block text-muted">Stock CJ : {p.inventory ?? "non communiqué"}</span>
                        {done && <span className="mt-1 block font-semibold text-emerald-700">Déjà importé</span>}
                      </span>
                    </label>
                  );
                })}
              </div>
              {results.items.length === 0 && <p className="text-sm text-muted">Aucun produit CJ ne correspond.</p>}
            </AdminForm>
          )}
          {results && results.totalPages > 1 && (
            <div className="flex gap-3 text-sm">
              {page > 1 && <Link href={link(page - 1)} className="font-semibold text-electric-600">← Page précédente</Link>}
              {page < results.totalPages && <Link href={link(page + 1)} className="font-semibold text-electric-600">Page suivante →</Link>}
            </div>
          )}
        </div>
        <div className="space-y-6">
          <Panel title="Taux USD → EUR">
            <p className="mb-3 text-xs text-muted">
              {cj.usdToEurRate ? `Actuel : 1 USD = ${cj.usdToEurRate} EUR (mis à jour le ${formatDate(cj.rateUpdatedAt, true)}${cj.rateSource ? `, ${cj.rateSource}` : ""}).` : "Non renseigné."} Utilisé pour convertir les prix d&apos;achat CJ ; les prix de vente ne changent pas.
            </p>
            <p className="mb-3 text-xs text-muted" data-testid="fx-mode">
              {cj.rateAuto
                ? "Mise à jour automatique : active (taux de référence BCE, vérifié toutes les 6 h, appliqué si l'écart dépasse 0,5 %)."
                : "Mise à jour automatique : suspendue (taux saisi à la main)."}
            </p>
            {cj.rateAuto && cj.rateLastError && <Alert tone="warning" title="Dernière mise à jour automatique en échec">{cj.rateLastError}. Le taux en place reste utilisé.</Alert>}
            {hasPermission(user, "supplier:write") && (
              <div className="space-y-3">
                <AdminForm action={cjRateAction} submit="Saisir à la main" inline>
                  <input type="hidden" name="supplierId" value={id} />
                  <Input name="rate" inputMode="decimal" defaultValue={cj.usdToEurRate ?? ""} placeholder="ex. 0,86" className="h-9 w-28" />
                </AdminForm>
                {!cj.rateAuto && (
                  <AdminForm action={cjRateAutoAction} submit="Réactiver le taux automatique" inline>
                    <input type="hidden" name="supplierId" value={id} />
                  </AdminForm>
                )}
              </div>
            )}
          </Panel>
          <Panel title="Comment ça marche">
            <ol className="list-decimal space-y-1 pl-4 text-xs text-muted">
              <li>Chaque produit est créé en <strong>brouillon</strong> avec ses photos, sa description, ses variantes et ses références CJ.</li>
              <li>Le prix de vente vient de la règle de marge du fournisseur (arrondi à ,90 €).</li>
              <li>La catégorie vient de la correspondance des catégories CJ.</li>
              <li>Relisez la fiche (titre et description en anglais à traduire, prix), puis publiez-la.</li>
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
