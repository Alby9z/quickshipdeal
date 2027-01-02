import "server-only";
import type { Prisma, Supplier } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { getCjProduct, type CjProductDetail } from "@/integrations/cj/catalog";
import { CjApiError } from "@/integrations/cj/client";
import { supplierAdapter } from "@/integrations/suppliers";
import { notifyAdmins } from "@/modules/audit/service";
import { getSetting } from "@/modules/settings/service";
import { usdToEurCents } from "./cj-import";
import { applySupplierSnapshot, markRemovedAtSupplier } from "./supplier-sync-core";

/**
 * Synchronisation des produits CJ déjà importés : prix d'achat (convertis en euros) et stock,
 * produit par produit via GET /product/query. Aucune donnée n'est inventée : si CJ ne répond pas,
 * le produit garde ses valeurs et l'erreur est journalisée dans SupplierSync.
 *
 * Idempotente (elle ne fait que recopier l'état CJ) et protégée contre les exécutions simultanées.
 */
export const CJ_SYNC_KIND = "cj_products";

export { bestAvailability } from "./supplier-sync-core";

export type CjSyncOptions = {
  /** Nombre maximal de produits CJ interrogés (1 requête/seconde). */
  limit?: number;
  /** Temps maximal en millisecondes ; on s'arrête proprement avant. */
  budgetMs?: number;
  /** Écart minimal avec la synchro précédente (évite les doubles déclenchements). 0 = pas de garde. */
  minIntervalMs?: number;
  triggeredById?: string;
  /** Attente avant une nouvelle tentative (CJ injoignable ou limite de fréquence). */
  retryDelayMs?: number;
  /** Pour les tests : remplace l'appel réseau à CJ. */
  fetchProduct?: (pid: string) => Promise<CjProductDetail>;
};

/**
 * Erreurs passagères : CJ injoignable / délai dépassé (pas de code) ou limite de fréquence (1600200).
 * Un refus métier (produit retiré, clé invalide…) n'est pas retenté.
 */
function transient(e: unknown) {
  if (!(e instanceof CjApiError)) return false;
  return e.code === undefined || e.code === 1600200 || e.code === 429;
}

async function withRetry<T>(fn: () => Promise<T>, delayMs: number, attempts = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= attempts || !transient(e)) throw e;
      await new Promise((r) => setTimeout(r, delayMs * i));
    }
  }
}

/** Quota quotidien de l'API CJ épuisé : inutile d'insister, la suite au prochain passage. */
export function isCjQuotaExhausted(message: string) {
  return /insufficient api points/i.test(message);
}

export type CjSyncResult = { status: "skipped"; reason: string } | { status: "done"; syncId: string; products: number; updated: number; priceChanges: number; errors: number; removed: number };

/** Message CJ indiquant un produit supprimé, retiré de la vente ou inexistant. */
export function isRemovedAtCj(message: string) {
  return /(not exist|does ?n[o']t exist|no longer|removed|off[- ]?(the[- ]?)?shel|delisted|discontinued|product.{0,20}not found|invalid pid|下架)/i.test(message);
}

/** Produit retiré chez CJ : cœur commun (retiré de la vente, jamais supprimé). */
const markRemovedAtCj = markRemovedAtSupplier;

export async function syncCjProducts(opts: CjSyncOptions = {}): Promise<CjSyncResult> {
  const { limit = 200, budgetMs = 240_000, minIntervalMs = 0, triggeredById, fetchProduct = getCjProduct, retryDelayMs = 3_000 } = opts;
  const started = Date.now();
  const supplier = await db.supplier.findFirst({ where: { type: "CJDROPSHIPPING", deletedAt: null }, orderBy: { createdAt: "asc" } });
  if (!supplier) return { status: "skipped", reason: "Aucun fournisseur CJ" };
  if (!supplier.isEnabled) return { status: "skipped", reason: "Fournisseur CJ désactivé" };
  if (!supplierAdapter("CJDROPSHIPPING").configured()) return { status: "skipped", reason: "CJ_API_KEY absente" };

  // Une synchro en cours (moins de 15 min) ou trop récente : on ne relance pas.
  const recent = await db.supplierSync.findFirst({ where: { supplierId: supplier.id, kind: CJ_SYNC_KIND }, orderBy: { createdAt: "desc" } });
  if (recent?.status === "RUNNING" && recent.createdAt.getTime() > Date.now() - 15 * 60_000) return { status: "skipped", reason: "Synchronisation déjà en cours" };
  if (minIntervalMs > 0 && recent && recent.createdAt.getTime() > Date.now() - minIntervalMs) return { status: "skipped", reason: "Synchronisation récente" };

  const { usdToEurRate, previousUsdToEurRate } = await getSetting("cj");
  if (!usdToEurRate) return { status: "skipped", reason: "Taux USD → EUR non renseigné" };

  // Produits CJ liés à la boutique, les moins récemment synchronisés d'abord.
  const groups = await db.supplierProduct.groupBy({
    by: ["externalProductId"],
    where: { supplierId: supplier.id, productId: { not: null }, externalProductId: { not: null } },
    _min: { lastSyncedAt: true },
  });
  const pids = groups
    .filter((g): g is typeof g & { externalProductId: string } => Boolean(g.externalProductId))
    .sort((a, b) => (a._min.lastSyncedAt?.getTime() ?? 0) - (b._min.lastSyncedAt?.getTime() ?? 0))
    .slice(0, limit)
    .map((g) => g.externalProductId);
  if (pids.length === 0) return { status: "skipped", reason: "Aucun produit CJ importé" };

  const sync = await db.supplierSync.create({ data: { supplierId: supplier.id, kind: CJ_SYNC_KIND, status: "RUNNING", startedAt: new Date(), triggeredById } });
  let products = 0, updated = 0, priceChanges = 0, errors = 0, removed = 0;
  const log: string[] = [];
  // L'écriture en base d'un produit se fait pendant la lecture du suivant chez CJ (une seule à la fois) :
  // la limite d'un appel CJ par seconde reste respectée, sans attendre la base entre deux appels.
  let writing: Promise<void> = Promise.resolve();
  const write = async (pid: string, cj: CjProductDetail) => {
    try {
      const r = await db.$transaction((tx) => applyCjProduct(tx, supplier, pid, cj, usdToEurRate, previousUsdToEurRate), { timeout: 30_000 });
      updated += r.updated;
      priceChanges += r.priceChanges;
      if (r.missing.length && log.length < 100) log.push(`${pid} : variante(s) absente(s) chez CJ → ${r.missing.join(", ")}`);
    } catch (e) {
      errors++;
      if (log.length < 100) log.push(`${pid} : ${(e as Error).message}`);
    }
  };
  for (const pid of pids) {
    if (Date.now() - started > budgetMs) {
      log.push(`Arrêt après ${products} produit(s) : temps imparti atteint, la suite au prochain passage.`);
      break;
    }
    products++;
    try {
      const cj = await withRetry(() => fetchProduct(pid), retryDelayMs);
      await writing;
      writing = write(pid, cj);
    } catch (e) {
      const message = (e as Error).message;
      if (isRemovedAtCj(message)) {
        // Produit retiré du catalogue CJ : retiré de la vente (jamais supprimé), variantes indisponibles.
        const n = await markRemovedAtCj(supplier.id, pid);
        removed += n;
        if (log.length < 100) log.push(`${pid} : retiré chez CJ (${message}) → ${n} produit(s) retiré(s) de la vente`);
        continue;
      }
      errors++;
      if (log.length < 100) log.push(`${pid} : ${message}`);
      if (isCjQuotaExhausted(message)) {
        log.push(`Arrêt après ${products} produit(s) : quota quotidien de l'API CJ épuisé, la suite au prochain passage.`);
        break;
      }
    }
  }
  await writing;
  if (removed) log.push(`${removed} produit(s) retiré(s) de la vente car supprimé(s) ou indisponible(s) chez CJ.`);
  const status = errors === 0 ? "SUCCESS" : errors === products ? "FAILED" : "PARTIAL";
  await db.supplierSync.update({
    where: { id: sync.id },
    data: { status, finishedAt: new Date(), itemsTotal: products, itemsUpdated: updated, priceChanges, errorsCount: errors, log },
  });
  if (status === "FAILED") {
    logger.error({ supplierId: supplier.id, errors }, "Synchronisation CJ en échec");
    await notifyAdmins({ level: "error", type: "supplier_sync_failed", title: "Synchronisation CJ en échec", body: log[0] ?? "Aucun produit n'a pu être mis à jour.", link: `/admin/fournisseurs/${supplier.id}` });
  }
  return { status: "done", syncId: sync.id, products, updated, priceChanges, errors, removed };
}

/**
 * Vrai si un changement de coût s'explique entièrement par le changement du taux USD → EUR
 * (prix CJ en dollars inchangé) : l'alerte « prix d'achat modifié » est alors inutile, une seule
 * notification ayant annoncé le nouveau taux. Le coût et son historique sont tout de même enregistrés.
 */
export function isRateOnlyChange(oldCents: number, newCents: number, previousRate: number | null, rate: number) {
  if (!previousRate || previousRate === rate || oldCents <= 0) return false;
  return Math.abs(Math.round((oldCents * rate) / previousRate) - newCents) <= 2;
}

/** Recopie l'état d'un produit CJ sur ses références fournisseur, ses variantes et le produit boutique (cœur commun). */
export async function applyCjProduct(tx: Prisma.TransactionClient, supplier: Supplier, pid: string, cj: CjProductDetail, rate: number, previousRate: number | null = null) {
  const cost = (usd: number | null | undefined) => (usd == null ? null : usdToEurCents(usd, rate));
  const byVid = new Map(cj.variants.map((v) => [v.vid, v]));
  const bySku = new Map(cj.variants.map((v) => [v.sku, v]));
  return applySupplierSnapshot(tx, supplier, pid, {
    resolve: (sp) => {
      const v = (sp.externalId ? byVid.get(sp.externalId) : undefined) ?? bySku.get(sp.externalSku);
      if (v) return { costCents: cost(v.priceUsdCents ?? cj.priceUsdCents), stock: v.inventory };
      // Produit sans variante détaillée : le stock et le prix sont ceux du produit.
      if (cj.variants.length === 0) return { costCents: cost(cj.priceUsdCents), stock: null };
      return null;
    },
    productCostCents: cost(cj.priceUsdCents),
    silentIf: (oldCents, newCents) => isRateOnlyChange(oldCents, newCents, previousRate, rate),
  });
}
