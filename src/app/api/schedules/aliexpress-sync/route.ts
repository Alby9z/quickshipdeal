import { handleSchedule } from "@vercel/schedules";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { syncAliExpressProducts } from "@/modules/suppliers/aliexpress-sync";

/**
 * Synchronisation planifiée des produits AliExpress (coûts d'achat, stocks, produits retirés), toutes les heures à :27
 * (décalée de la synchro CJ de :07). Ne fait rien tant que le fournisseur AliExpress n'existe pas, est désactivé,
 * n'a pas ses clés ou son autorisation. Aucun prix de vente modifié, aucune commande, aucun paiement.
 * Fonction privée : déclencheur `schedule/v1beta` dans vercel.json (pas d'URL publique).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export const preferredRegion = "fra1";

export const POST = handleSchedule(async (meta) => {
  await db.$queryRaw`SELECT 1`;
  const r = await syncAliExpressProducts({ limit: 150, budgetMs: 220_000, minIntervalMs: 50 * 60_000 });
  logger.info({ schedule: meta.name, executionId: meta.executionId, ...r }, "Synchronisation AliExpress planifiée");
});
