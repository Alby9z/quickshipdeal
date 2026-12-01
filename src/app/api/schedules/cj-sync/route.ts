import { handleSchedule } from "@vercel/schedules";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { syncCjProducts } from "@/modules/suppliers/cj-sync";

/**
 * Synchronisation planifiée des produits CJ (prix d'achat et stocks), toutes les 6 heures.
 * Fonction privée : déclarée avec le déclencheur `schedule/v1beta` dans vercel.json,
 * seul le planificateur Vercel peut l'appeler (pas d'URL publique, pas de secret à gérer).
 * Garde-fou supplémentaire : une exécution moins d'une heure après la précédente ne fait rien.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;
// Les exécutions planifiées partaient de sfo1 (Californie) et n'atteignaient pas la base Neon
// de Francfort : on fixe la région au même endroit que le reste du site et que la base.
export const preferredRegion = "fra1";

/** Réveille la base (Neon peut être en veille) avant de lancer la synchro : 3 essais espacés. */
async function waitForDatabase() {
  for (let attempt = 1; ; attempt++) {
    try {
      await db.$queryRaw`SELECT 1`;
      return;
    } catch (e) {
      if (attempt >= 3) throw e;
      logger.warn({ attempt }, "Base injoignable, nouvel essai de connexion");
      await new Promise((r) => setTimeout(r, attempt * 5_000));
    }
  }
}

export const POST = handleSchedule(async (meta) => {
  await waitForDatabase();
  const r = await syncCjProducts({ limit: 200, budgetMs: 240_000, minIntervalMs: 60 * 60_000 });
  logger.info({ schedule: meta.name, executionId: meta.executionId, ...r }, "Synchronisation CJ planifiée");
});
