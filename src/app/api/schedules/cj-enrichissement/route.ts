import { handleSchedule } from "@vercel/schedules";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { audit } from "@/modules/audit/service";
import { getSetting } from "@/modules/settings/service";
import { logDiscoveryRun, runDiscovery } from "@/modules/suppliers/cj-discovery";

/**
 * Enrichissement planifié du catalogue depuis CJ (lecture seule chez CJ : recherche, fiche, stock, transport).
 * Ne fait rien tant que le réglage catalog.autoDiscoveryUntil n'est pas une date future : la tâche s'arrête
 * d'elle-même à l'échéance. Les produits retenus (marge positive livraison offerte, TVA comprise) arrivent
 * en BROUILLON avec l'étiquette « cj-a-traduire » : rien n'est publié sans fiche française relue.
 * Aucune commande, aucun paiement. Quota CJ partagé avec la synchro horaire (:07) : passage décalé (:37),
 * arrêt immédiat si le quota quotidien est épuisé. Fonction privée (déclencheur schedule/v1beta).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 800;
export const preferredRegion = "fra1";

const BUDGET_MS = 700_000;
const LOCK_MS = 790_000;

export const POST = handleSchedule(async (meta) => {
  const { autoDiscoveryUntil } = await getSetting("catalog");
  if (!autoDiscoveryUntil || new Date(autoDiscoveryUntil).getTime() < Date.now()) return;
  const supplier = await db.supplier.findFirst({ where: { type: "CJDROPSHIPPING", deletedAt: null, isEnabled: true }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!supplier) return;
  const running = await db.auditLog.findFirst({ where: { action: "supplier.cj_discovery_run", entityId: supplier.id, createdAt: { gt: new Date(Date.now() - LOCK_MS) } } });
  if (running) {
    logger.info({ schedule: meta.name }, "Enrichissement CJ déjà en cours : passage ignoré");
    return;
  }
  await logDiscoveryRun(supplier.id, { phase: "start", budgetMs: BUDGET_MS, only: null });
  const r = await runDiscovery(supplier.id, BUDGET_MS, null);
  await audit({ action: "supplier.cj_discovery_done", entityType: "Supplier", entityId: supplier.id, changes: { ...r, scheduled: true } });
  logger.info({ schedule: meta.name, executionId: meta.executionId, ...r }, "Enrichissement CJ planifié");
});
