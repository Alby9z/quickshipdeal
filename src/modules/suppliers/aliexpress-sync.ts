import "server-only";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { AliExpressApiError, aliexpressConfigured } from "@/integrations/aliexpress/client";
import { getAeProduct } from "@/integrations/aliexpress/catalog";
import type { AeProductDetail } from "@/integrations/aliexpress/parse";
import { notifyAdmins } from "@/modules/audit/service";
import { getSetting } from "@/modules/settings/service";
import { applySupplierSnapshot, markRemovedAtSupplier } from "./supplier-sync-core";

/**
 * Synchronisation des produits AliExpress importés : coût d'achat (euros) et stock de chaque variante,
 * via le cœur commun (le prix de vente n'est JAMAIS modifié, un changement de coût est signalé).
 * Indépendante de CJ : désactiver l'un des fournisseurs n'affecte pas l'autre.
 */
export const AE_SYNC_KIND = "aliexpress_products";

export type AeSyncResult = { status: "skipped"; reason: string } | { status: "done"; syncId: string; products: number; updated: number; priceChanges: number; errors: number; removed: number };

export function isRemovedAtAliExpress(message: string) {
  return /(not exist|does ?n[o']t exist|offline|off[- ]?shelf|delisted|no longer|not available|product.{0,20}not found|item.{0,20}not found|下架)/i.test(message);
}

export async function syncAliExpressProducts(opts: { limit?: number; budgetMs?: number; minIntervalMs?: number; triggeredById?: string; fetchProduct?: (id: string) => Promise<AeProductDetail> } = {}): Promise<AeSyncResult> {
  const { limit = 150, budgetMs = 200_000, minIntervalMs = 0, triggeredById, fetchProduct = getAeProduct } = opts;
  const started = Date.now();
  const supplier = await db.supplier.findFirst({ where: { type: "ALIEXPRESS", deletedAt: null }, orderBy: { createdAt: "asc" } });
  if (!supplier) return { status: "skipped", reason: "Aucun fournisseur AliExpress" };
  if (!supplier.isEnabled) return { status: "skipped", reason: "Fournisseur AliExpress désactivé" };
  if (!aliexpressConfigured()) return { status: "skipped", reason: "ALIEXPRESS_APP_KEY / ALIEXPRESS_APP_SECRET absentes" };
  if (!(await getSetting("aliexpress")).syncEnabled) return { status: "skipped", reason: "Synchronisation AliExpress coupée dans les réglages" };

  const recent = await db.supplierSync.findFirst({ where: { supplierId: supplier.id, kind: AE_SYNC_KIND }, orderBy: { createdAt: "desc" } });
  if (recent?.status === "RUNNING" && recent.createdAt.getTime() > Date.now() - 10 * 60_000) return { status: "skipped", reason: "Synchronisation déjà en cours" };
  if (minIntervalMs > 0 && recent && recent.createdAt.getTime() > Date.now() - minIntervalMs) return { status: "skipped", reason: "Synchronisation récente" };

  const groups = await db.supplierProduct.groupBy({ by: ["externalProductId"], where: { supplierId: supplier.id, productId: { not: null }, externalProductId: { not: null } }, _min: { lastSyncedAt: true } });
  const ids = groups
    .filter((g): g is typeof g & { externalProductId: string } => Boolean(g.externalProductId))
    .sort((a, b) => (a._min.lastSyncedAt?.getTime() ?? 0) - (b._min.lastSyncedAt?.getTime() ?? 0))
    .slice(0, limit)
    .map((g) => g.externalProductId);
  if (!ids.length) return { status: "skipped", reason: "Aucun produit AliExpress importé" };

  const sync = await db.supplierSync.create({ data: { supplierId: supplier.id, kind: AE_SYNC_KIND, status: "RUNNING", startedAt: new Date(), triggeredById } });
  let products = 0, updated = 0, priceChanges = 0, errors = 0, removed = 0;
  const log: string[] = [];
  for (const id of ids) {
    if (Date.now() - started > budgetMs) {
      log.push(`Arrêt après ${products} produit(s) : temps imparti atteint, la suite au prochain passage.`);
      break;
    }
    products++;
    try {
      const ae = await fetchProduct(id);
      if (!ae.onSale) throw new AliExpressApiError("product offline");
      const bySku = new Map(ae.variants.map((v) => [v.skuId, v]));
      const r = await db.$transaction(
        (tx) =>
          applySupplierSnapshot(tx, supplier, id, {
            resolve: (sp) => {
              const v = sp.externalId ? bySku.get(sp.externalId) : undefined;
              if (!v) return null;
              return { costCents: v.currency === "EUR" ? v.priceCents : null, stock: v.stock };
            },
            productCostCents: null,
          }),
        { timeout: 30_000 },
      );
      updated += r.updated;
      priceChanges += r.priceChanges;
      if (r.missing.length && log.length < 100) log.push(`${id} : variante(s) absente(s) chez AliExpress → ${r.missing.join(", ")}`);
    } catch (e) {
      const message = (e as Error).message;
      if (isRemovedAtAliExpress(message)) {
        const n = await markRemovedAtSupplier(supplier.id, id);
        removed += n;
        if (log.length < 100) log.push(`${id} : retiré chez AliExpress → ${n} produit(s) retiré(s) de la vente`);
        continue;
      }
      errors++;
      if (log.length < 100) log.push(`${id} : ${message}`);
      if (e instanceof AliExpressApiError && (e.code === "NOT_AUTHORIZED" || e.code === "TOKEN_EXPIRED")) {
        log.push("Arrêt : autorisation AliExpress absente ou expirée.");
        break;
      }
    }
  }
  const status = errors === 0 ? "SUCCESS" : errors === products ? "FAILED" : "PARTIAL";
  await db.supplierSync.update({ where: { id: sync.id }, data: { status, finishedAt: new Date(), itemsTotal: products, itemsUpdated: updated, priceChanges, errorsCount: errors, log } });
  if (status === "FAILED") {
    logger.error({ supplierId: supplier.id, errors }, "Synchronisation AliExpress en échec");
    await notifyAdmins({ level: "error", type: "supplier_sync_failed", title: "Synchronisation AliExpress en échec", body: log[0] ?? "Aucun produit n'a pu être mis à jour.", link: `/admin/fournisseurs/${supplier.id}` });
  }
  return { status: "done", syncId: sync.id, products, updated, priceChanges, errors, removed };
}
