import { handleSchedule } from "@vercel/schedules";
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

export const POST = handleSchedule(async (meta) => {
  const r = await syncCjProducts({ limit: 200, budgetMs: 240_000, minIntervalMs: 60 * 60_000 });
  logger.info({ schedule: meta.name, executionId: meta.executionId, ...r }, "Synchronisation CJ planifiée");
});
