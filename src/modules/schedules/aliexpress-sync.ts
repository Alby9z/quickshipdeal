import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { syncAliExpressProducts } from "@/modules/suppliers/aliexpress-sync";
import type { ScheduleRun } from "./types";

/**
 * Synchronisation planifiée des produits AliExpress (coûts d'achat, stocks, produits retirés), toutes les heures à :27
 * (décalée de la synchro CJ de :07). Ne fait rien tant que le fournisseur AliExpress n'existe pas, est désactivé,
 * n'a pas ses clés ou son autorisation. Aucun prix de vente modifié, aucune commande, aucun paiement.
 */
export async function runAliExpressSync(meta: ScheduleRun) {
  await db.$queryRaw`SELECT 1`;
  const r = await syncAliExpressProducts({ limit: 150, budgetMs: 220_000, minIntervalMs: 50 * 60_000 });
  logger.info({ schedule: meta.name, executionId: meta.executionId, ...r }, "Synchronisation AliExpress planifiée");
}
