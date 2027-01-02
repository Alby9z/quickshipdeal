import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/modules/audit/service";
import { searchCjProducts, type CjProductSummary } from "@/integrations/cj/catalog";
import { getSetting } from "@/modules/settings/service";
import { importCuratedEntry, type CuratedOutcome } from "./cj-curated-import";
import { DEFAULT_CJ_KEYWORDS } from "./cj-keywords";
import { isCjQuotaExhausted } from "./cj-sync";

/**
 * Enrichissement automatique du catalogue à partir du VRAI catalogue CJ :
 * pour chaque sous-catégorie sous l'objectif (réglage catalog.targetPerCategory), recherche CJ par mots-clés,
 * pré-filtre (prix d'achat, photo, stock, marques protégées, produits interdits, doublons),
 * puis import contrôlé (transport réel vers la France, marge positive livraison offerte) en BROUILLON.
 * Le produit reste en brouillon avec son titre anglais CJ tant qu'une fiche française n'a pas été rédigée et relue.
 */

export const DISCOVERY_TAG = "cj-a-traduire";
const ITEM_ACTION = "supplier.cj_discovery_item";

/** Marques protégées : risque de contrefaçon. */
const PROTECTED = /\b(air ?pods?|apple watch|disney|marvel|pok[eé]mon|sanrio|hello kitty|nike|adidas|gucci|chanel|rolex|louis vuitton|harry potter|star wars|barbie|lego|minecraft|spider-?man|frozen|dior|prada|versace|supreme|stanley)\b/i;
/** Produits que la boutique ne vend pas (réglementés, dangereux, ou hors sujet). */
const FORBIDDEN = /\b(sex|adult toy|erotic|lingerie|knife|knives|blade|dagger|machete|crossbow|slingshot|pepper spray|stun|taser|gun|pistol|rifle|airsoft|e-?cig|vape|hookah|tobacco|cbd|medicine|medical device|syringe|contact lens|wig|hair extension|tattoo|lighter fluid|butane)\b/i;
/** Hors univers enfants, on écarte les articles explicitement destinés aux bébés et enfants (marquage CE jouets). */
const CHILD = /\b(baby|infant|toddler|newborn|kid'?s?|kids|child|children|boys?|girls?)\b/i;

export type DiscoveryOutcome = CuratedOutcome & { category: string; name?: string };

/** Mots-clés effectifs d'une sous-catégorie : réglage administrateur, sinon valeurs par défaut. */
export async function keywordsFor(slug: string) {
  const { cjKeywords } = await getSetting("catalog");
  return cjKeywords[slug]?.length ? cjKeywords[slug] : (DEFAULT_CJ_KEYWORDS[slug] ?? []);
}

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 2);
/** Empreinte grossière d'un titre CJ (6 premiers mots significatifs triés) pour repérer les quasi-doublons. */
export function titleFingerprint(name: string) {
  return [...new Set(words(name))].slice(0, 6).sort().join(" ");
}

/** Le produit de la liste CJ mérite-t-il un contrôle complet ? (filtre gratuit, sans appel CJ supplémentaire) */
export function prefilter(p: CjProductSummary, slug: string, opts: { minCents: number; maxCents: number }): string | null {
  if (!p.image) return "aucune photo";
  if (p.priceUsdCents == null) return "prix CJ absent";
  if (p.priceUsdCents < opts.minCents) return "prix d'achat trop bas : transport non couvert";
  if (p.priceUsdCents > opts.maxCents) return "prix d'achat trop élevé";
  if (p.inventory != null && p.inventory <= 0) return "rupture de stock chez CJ";
  if (PROTECTED.test(p.name)) return "marque protégée (risque de contrefaçon)";
  if (FORBIDDEN.test(p.name)) return "produit hors charte";
  if (!slug.startsWith("enfants-") && CHILD.test(p.name)) return "article pour enfants hors univers enfants";
  return null;
}

/** Résultats déjà journalisés (tout pid déjà examiné n'est pas réexaminé, sauf erreur technique). */
async function examined(supplierId: string) {
  const [logs, curated] = await Promise.all([
    db.auditLog.findMany({ where: { action: ITEM_ACTION, entityId: supplierId }, select: { changes: true } }),
    db.auditLog.findMany({ where: { action: "supplier.cj_curated_item", entityId: supplierId }, select: { changes: true } }),
  ]);
  const seen = new Set<string>();
  for (const l of [...logs, ...curated]) {
    const c = l.changes as { pid?: string; status?: string } | null;
    if (c?.pid && c.status !== "error") seen.add(c.pid);
  }
  return seen;
}

/** Nombre de produits CJ (publiés ou en brouillon, non supprimés) par sous-catégorie. */
export async function countsByCategory(supplierId: string) {
  const rows = await db.product.groupBy({ by: ["primaryCategoryId"], where: { supplierId, deletedAt: null }, _count: true });
  return new Map(rows.map((r) => [r.primaryCategoryId, r._count]));
}

/**
 * Un passage d'enrichissement, borné dans le temps. Les sous-catégories les moins fournies passent en premier.
 * Journalise chaque produit examiné (importé ou écarté, avec la raison).
 */
export async function runDiscovery(supplierId: string, budgetMs: number, onlySlug?: string | null, maxImports = Infinity) {
  const started = Date.now();
  let importedTotal = 0;
  const over = () => importedTotal >= maxImports || Date.now() - started > budgetMs;
  const { targetPerCategory, minCostUsd, maxCostUsd } = await getSetting("catalog");
  const opts = { minCents: Math.round(minCostUsd * 100), maxCents: Math.round(maxCostUsd * 100) };
  const subs = await db.category.findMany({ where: { parentId: { not: null }, isVisible: true, ...(onlySlug ? { slug: onlySlug } : {}) }, select: { id: true, slug: true } });
  const counts = await countsByCategory(supplierId);
  const queue = subs
    .map((c) => ({ ...c, have: counts.get(c.id) ?? 0 }))
    // Univers enfants : marquage CE non attesté par CJ, les produits ne pourraient pas être publiés → non recherchés,
    // sauf demande explicite pour une sous-catégorie donnée.
    .filter((c) => c.have < targetPerCategory && (onlySlug || !c.slug.startsWith("enfants-")))
    .sort((a, b) => a.have - b.have);
  const seen = await examined(supplierId);
  const existing = await db.product.findMany({ where: { supplierId, deletedAt: null }, select: { supplierProducts: { select: { externalProductId: true }, take: 1 } } });
  for (const p of existing) for (const sp of p.supplierProducts) if (sp.externalProductId) seen.add(sp.externalProductId);
  const fingerprints = new Set<string>();

  const summary: Record<string, { imported: number; skipped: number }> = {};
  // Quota quotidien CJ épuisé : on arrête tout pour laisser la synchronisation reprendre dès sa remise à zéro.
  let quotaExhausted = false;
  for (const cat of queue) {
    if (quotaExhausted || over()) break;
    let need = targetPerCategory - cat.have;
    summary[cat.slug] = { imported: 0, skipped: 0 };
    for (const keyWord of await keywordsFor(cat.slug)) {
      if (quotaExhausted || need <= 0 || over()) break;
      let marginMisses = 0; // un mot-clé qui ne remonte que des articles déficitaires est abandonné
      for (const page of [1, 2]) {
        if (quotaExhausted || need <= 0 || over()) break;
        let items: CjProductSummary[] = [];
        try {
          items = (await searchCjProducts({ keyWord, page, size: 40 })).items;
        } catch (e) {
          if (isCjQuotaExhausted((e as Error).message)) quotaExhausted = true;
          break;
        }
        if (!items.length) break;
        if (marginMisses > 12) break;
        for (const item of items) {
          if (quotaExhausted || need <= 0 || over() || marginMisses > 12) break;
          if (seen.has(item.pid)) continue;
          seen.add(item.pid);
          const fp = titleFingerprint(item.name);
          let outcome: DiscoveryOutcome;
          const reason = prefilter(item, cat.slug, opts) ?? (fingerprints.has(fp) ? "quasi-doublon d'un produit déjà retenu" : null);
          if (reason) {
            outcome = { pid: item.pid, status: "skipped", reason, category: cat.slug, name: item.name };
          } else {
            try {
              const r = await importCuratedEntry(supplierId, { pid: item.pid, category: cat.slug, name: item.name.slice(0, 180) });
              outcome = { ...r, category: cat.slug, name: item.name };
              if (r.status === "imported") {
                fingerprints.add(fp);
                await db.product.update({ where: { id: r.productId }, data: { tags: { push: DISCOVERY_TAG } } });
              }
            } catch (e) {
              outcome = { pid: item.pid, status: "error", reason: (e as Error).message.slice(0, 200), category: cat.slug, name: item.name };
              if (isCjQuotaExhausted((e as Error).message)) quotaExhausted = true;
            }
          }
          if (outcome.status === "skipped" && outcome.reason.startsWith("marge insuffisante")) marginMisses++;
          if (outcome.status === "imported") {
            marginMisses = 0;
            need--;
            importedTotal++;
            summary[cat.slug]!.imported++;
          } else summary[cat.slug]!.skipped++;
          // Les écarts du pré-filtre ne sont pas journalisés un par un (volume) ; les contrôles complets le sont.
          if (!reason || outcome.status !== "skipped") await audit({ action: ITEM_ACTION, entityType: "Supplier", entityId: supplierId, changes: { ...outcome, keyWord } });
        }
      }
    }
  }
  return { elapsedMs: Date.now() - started, summary, quotaExhausted };
}

/** Journal des produits examinés par l'enrichissement (contrôles complets). */
export async function discoveryLog(supplierId: string, since?: Date) {
  const logs = await db.auditLog.findMany({ where: { action: ITEM_ACTION, entityId: supplierId, ...(since ? { createdAt: { gt: since } } : {}) }, orderBy: { createdAt: "asc" }, select: { changes: true } });
  return logs.map((l) => l.changes as DiscoveryOutcome & { keyWord?: string });
}

export async function logDiscoveryRun(supplierId: string, changes: { phase: string; budgetMs: number; only: string | null }) {
  await audit({ action: "supplier.cj_discovery_run", entityType: "Supplier", entityId: supplierId, changes });
}
