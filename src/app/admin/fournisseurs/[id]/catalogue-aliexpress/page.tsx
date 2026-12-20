/* eslint-disable @next/next/no-img-element -- Vignettes distantes du catalogue AliExpress */
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff, hasPermission } from "@/modules/auth/session";
import { AdminTitle, Panel } from "@/components/admin/ui";
import { AdminForm } from "@/components/admin/action-form";
import { Alert } from "@/components/ui/misc";
import { Textarea } from "@/components/ui/form";
import { formatEuros } from "@/lib/money";
import { aeImportProductsAction } from "@/actions/admin-aliexpress";
import { aliexpressConfigured, aliexpressTokenInfo, AliExpressApiError } from "@/integrations/aliexpress/client";
import { searchAeProducts } from "@/integrations/aliexpress/catalog";
import type { AeSearchItem } from "@/integrations/aliexpress/parse";
import { applicableVatBps, priceFromMarginRule } from "@/modules/pricing/pricing";
import { getSetting } from "@/modules/settings/service";
import { marginRuleFor } from "@/modules/suppliers/aliexpress";

export const metadata = { title: "Catalogue AliExpress" };

/**
 * Recherche dans le catalogue AliExpress Dropshipping et sélection des produits à importer.
 * Le prix affiché ici est indicatif (sans transport) ; à l'import, chaque produit repasse par le moteur commun :
 * variantes UE seulement, transport réel vers la France, marge minimale, puis création en BROUILLON.
 */
export default async function AeCatalogue({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; cat?: string; page?: string }> }) {
  const user = await requireStaff("supplier:read");
  const { id } = await params;
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const cat = sp.cat?.trim() ?? "";
  const page = Math.max(1, Math.min(200, Number(sp.page) || 1));
  const s = await db.supplier.findFirst({ where: { id, deletedAt: null } });
  if (!s || s.type !== "ALIEXPRESS") notFound();
  const canImport = hasPermission(user, "product:write");

  const [tax, settings, rule, token, cats, shopCats] = await Promise.all([
    getSetting("tax"),
    getSetting("aliexpress"),
    marginRuleFor(s),
    aliexpressTokenInfo(),
    db.supplierCategoryMap.findMany({ where: { supplierId: id }, orderBy: { path: "asc" }, select: { externalId: true, path: true, categoryId: true } }),
    db.category.findMany({ where: { parentId: { not: null } }, orderBy: [{ parent: { position: "asc" } }, { position: "asc" }], select: { id: true, name: true, parent: { select: { name: true } } } }),
  ]);
  const ready = aliexpressConfigured() && Boolean(token);

  let results: { items: AeSearchItem[]; total: number | null } | null = null;
  let error: string | null = null;
  if ((q || cat) && ready) {
    try {
      results = await searchAeProducts({ keyword: q || undefined, categoryId: cat || undefined, page, size: 20 });
    } catch (e) {
      error = e instanceof AliExpressApiError ? `${e.message}${e.code ? ` (${e.code})` : ""}` : (e as Error).message;
    }
  }
  const imported = new Set(
    results
      ? (await db.supplierProduct.findMany({ where: { supplierId: id, externalProductId: { in: results.items.map((i) => i.productId) }, productId: { not: null } }, select: { externalProductId: true } })).map((r) => r.externalProductId)
      : [],
  );
  const vat = applicableVatBps(tax.defaultVatRateBps, tax.vatMode);
  const link = (p: number) => `/admin/fournisseurs/${id}/catalogue-aliexpress?${new URLSearchParams({ ...(q ? { q } : {}), ...(cat ? { cat } : {}), page: String(p) })}`;

  return (
    <>
      <AdminTitle title="Catalogue AliExpress" description="Recherchez des produits expédiés depuis l'UE et importez-les en brouillon, au même moteur de prix que CJ." actions={<Link href={`/admin/fournisseurs/${id}`} className="text-sm text-muted">← {s.name}</Link>} />
      {!aliexpressConfigured() && <Alert tone="warning" title="AliExpress non configuré">Renseignez ALIEXPRESS_APP_KEY et ALIEXPRESS_APP_SECRET dans les variables d&apos;environnement.</Alert>}
      {aliexpressConfigured() && !token && <Alert tone="warning" title="Compte AliExpress non autorisé">Connectez le compte AliExpress depuis la <Link href={`/admin/fournisseurs/${id}`} className="underline">fiche fournisseur</Link>.</Alert>}
      {!s.isEnabled && <Alert tone="info" title="Fournisseur désactivé">La recherche fonctionne, mais l&apos;import est bloqué tant que le fournisseur n&apos;est pas activé.</Alert>}
      {rule.type === "none" && <Alert tone="warning" title="Règle de marge manquante">Aucune règle sur AliExpress ni sur CJ : l&apos;import est impossible.</Alert>}
      <div className="mt-4 grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <form className="grid gap-2 sm:grid-cols-[1fr_16rem_auto]" action={`/admin/fournisseurs/${id}/catalogue-aliexpress`}>
            <input name="q" defaultValue={q} placeholder="Mot-clé (ex. lampe LED, gamelle chien…)" className="h-10 rounded-lg border border-line px-3 text-sm" />
            <select name="cat" defaultValue={cat} className="h-10 rounded-lg border border-line px-2 text-sm" aria-label="Catégorie AliExpress">
              <option value="">Toutes les catégories</option>
              {cats.map((c) => <option key={c.externalId} value={c.externalId}>{c.categoryId ? "✓ " : ""}{c.path}</option>)}
            </select>
            <button className="h-10 rounded-lg bg-night-900 px-4 text-sm font-semibold text-white">Rechercher</button>
          </form>
          {error && <Alert tone="error" title="Recherche AliExpress impossible">{error}</Alert>}
          {canImport && (
            <AdminForm action={aeImportProductsAction} submit="Importer la sélection en brouillon">
              <input type="hidden" name="supplierId" value={id} />
              {results && (
                <>
                  <p className="text-sm text-muted">{results.total ?? results.items.length} résultat(s) · page {page} · 10 produits maximum par import · prix indicatif hors transport</p>
                  <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                    {results.items.map((p) => {
                      const done = imported.has(p.productId);
                      const price = p.priceCents != null && p.currency === "EUR" ? priceFromMarginRule(p.priceCents, rule, vat) : null;
                      return (
                        <label key={p.productId} className={`flex gap-3 rounded-xl border bg-white p-3 ${done ? "border-emerald-300 opacity-70" : "border-line"}`}>
                          {!done && <input type="checkbox" name="pid" value={p.productId} className="mt-1 size-4 shrink-0" />}
                          {p.image ? <img src={p.image} alt="" loading="lazy" className="size-20 shrink-0 rounded-lg bg-surface object-cover" /> : <span className="size-20 shrink-0 rounded-lg bg-surface" />}
                          <span className="min-w-0 text-xs">
                            <span className="line-clamp-2 text-sm font-semibold text-night-900">{p.title}</span>
                            <span className="mt-1 block font-mono text-muted">{p.productId}</span>
                            <span className="mt-1 block">Prix AliExpress : {p.priceCents != null ? `${(p.priceCents / 100).toFixed(2)} ${p.currency}` : "non communiqué"}</span>
                            {price != null && <span className="block">Prix de vente indicatif : <strong>{formatEuros(price)}</strong></span>}
                            {p.orders != null && <span className="block text-muted">{p.orders} commande(s){p.rating ? ` · ${p.rating} d'avis positifs` : ""}</span>}
                            {done && <span className="mt-1 block font-semibold text-emerald-700">Déjà importé</span>}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {results.items.length === 0 && <p className="text-sm text-muted">Aucun produit ne correspond.</p>}
                </>
              )}
              <label className="block text-sm font-medium">Ou collez des liens / identifiants AliExpress (un par ligne)
                <Textarea name="links" placeholder="https://fr.aliexpress.com/item/1005….html" className="mt-1 min-h-16" />
              </label>
              <label className="block text-sm font-medium">Catégorie boutique (sinon : correspondance des catégories AliExpress)
                <select name="categoryId" defaultValue="" className="mt-1 h-10 w-full rounded-lg border border-line px-2 text-sm">
                  <option value="">— Automatique —</option>
                  {shopCats.map((c) => <option key={c.id} value={c.id}>{c.parent?.name} › {c.name}</option>)}
                </select>
              </label>
            </AdminForm>
          )}
          {results && (
            <div className="flex gap-3 text-sm">
              {page > 1 && <Link href={link(page - 1)} className="font-semibold text-electric-600">← Page précédente</Link>}
              {results.items.length >= 20 && <Link href={link(page + 1)} className="font-semibold text-electric-600">Page suivante →</Link>}
            </div>
          )}
        </div>
        <div className="space-y-6">
          <Panel title="Règles appliquées à l'import">
            <ol className="list-decimal space-y-1 pl-4 text-xs text-muted">
              <li>Seules les variantes expédiées depuis : <strong>{settings.allowedShipFrom.join(", ")}</strong>.</li>
              <li>Transport réel vers la France, livré en {settings.maxDeliveryDays} jours maximum.</li>
              <li>Prix = même moteur que CJ (règle de marge, TVA, arrondi x,90) ; produit écarté sous 1 € de marge après transport et frais Stripe, livraison offerte.</li>
              <li>Doublons refusés : produit déjà importé, ou nom très proche d&apos;un produit existant (tout fournisseur).</li>
              <li>Création en <strong>brouillon</strong>, étiquette « ae-a-traduire » : relire puis publier.</li>
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
