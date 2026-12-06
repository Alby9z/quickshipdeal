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

export const POST = handleSchedule(async (meta) => {
  await db.$queryRaw`SELECT 1`;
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
