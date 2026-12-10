import { handleSchedule } from "@vercel/schedules";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { lowStockAlerts, operationalAlerts, publishScheduledPosts, reconcilePendingOrders, remindAbandonedCarts, syncTracking } from "@/modules/maintenance/service";
import { syncCjTracking } from "@/modules/suppliers/cj-tracking";
import { retentionPurge } from "@/modules/privacy/retention";
import { retryPendingEmails } from "@/modules/emails/service";

/**
 * Maintenance planifiée (toutes les 15 min) — remplace le worker Redis, absent en production :
 * paiements en attente (rapprochement Stripe, libération du stock), articles de blog programmés,
 * suivi des colis CJ, alertes stock et alertes opérationnelles (commandes bloquées, colis en retard,
 * échéances de remboursement, e-mails en échec), nouvelles tentatives d'envoi des e-mails
 * et conservation des données (purge RGPD).
 * Fonction privée déclenchée uniquement par le planificateur Vercel (vercel.json).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export const preferredRegion = "fra1";

const TASKS: [string, () => Promise<unknown>][] = [
  ["reconcilePendingOrders", () => reconcilePendingOrders()],
  ["publishScheduledPosts", () => publishScheduledPosts()],
  ["syncCjTracking", () => syncCjTracking()],
  ["syncTracking", () => syncTracking()],
  ["lowStockAlerts", () => lowStockAlerts()],
  ["operationalAlerts", () => operationalAlerts()],
  ["remindAbandonedCarts", () => remindAbandonedCarts()],
  // Purge RGPD : simple comptage tant qu'elle n'est pas activée dans les paramètres.
  ["retentionPurge", () => retentionPurge()],
  ["retryPendingEmails", () => retryPendingEmails()],
];

/**
 * Réveil de la base : le calcul Neon se met en veille et peut dépasser le délai du pool Prisma (10 s)
 * au premier accès (erreurs P2024 « Timed out fetching a new connection »). On réessaie quelques fois
 * avant d'abandonner, au lieu d'échouer toute la maintenance sur un réveil lent.
 */
async function wakeDatabase(attempts = 4, delayMs = 5000): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await db.$queryRaw`SELECT 1`;
      return;
    } catch (e) {
      if (i >= attempts) throw e;
      logger.warn({ attempt: i, err: (e as Error).message }, "Base pas encore disponible, nouvel essai");
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

export const POST = handleSchedule(async (meta) => {
  await wakeDatabase();
  const results: Record<string, unknown> = {};
  for (const [name, fn] of TASKS) {
    try {
      results[name] = await fn();
    } catch (e) {
      results[name] = { error: (e as Error).message };
      logger.error({ err: e, task: name }, "Tâche de maintenance en échec");
    }
  }
  logger.info({ schedule: meta.name, executionId: meta.executionId, results }, "Maintenance planifiée");
});
