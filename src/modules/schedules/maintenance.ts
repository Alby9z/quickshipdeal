import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { withLease } from "@/lib/lease";
import { lowStockAlerts, operationalAlerts, publishScheduledPosts, reconcilePendingOrders, remindAbandonedCarts, syncTracking } from "@/modules/maintenance/service";
import { forwardPaidCjOrders } from "@/modules/suppliers/service";
import { syncCjTracking } from "@/modules/suppliers/cj-tracking";
import { retentionPurge } from "@/modules/privacy/retention";
import { retryPendingEmails } from "@/modules/emails/service";
import { prepareAutoCampaign } from "@/modules/newsletter/automation";
import { dispatchDueCampaigns } from "@/modules/newsletter/campaigns";
import type { ScheduleRun } from "./types";

/**
 * Maintenance planifiée (toutes les 15 min sur Vercel, toutes les heures sur Netlify) — remplace le worker Redis, absent en production :
 * paiements en attente (rapprochement Stripe, libération du stock), articles de blog programmés,
 * suivi des colis CJ, alertes stock et alertes opérationnelles (commandes bloquées, colis en retard,
 * échéances de remboursement, e-mails en échec), nouvelles tentatives d'envoi des e-mails
 * et conservation des données (purge RGPD).
 */

const TASKS: [string, () => Promise<unknown>][] = [
  ["reconcilePendingOrders", () => reconcilePendingOrders()],
  ["publishScheduledPosts", () => publishScheduledPosts()],
  // Commandes payées → CJ (création sans paiement) : ne fait rien tant que la transmission est désactivée.
  ["forwardPaidCjOrders", () => forwardPaidCjOrders()],
  ["syncCjTracking", () => syncCjTracking()],
  ["syncTracking", () => syncTracking()],
  ["lowStockAlerts", () => lowStockAlerts()],
  ["operationalAlerts", () => operationalAlerts()],
  ["remindAbandonedCarts", () => remindAbandonedCarts()],
  // Purge RGPD : simple comptage tant qu'elle n'est pas activée dans les paramètres.
  ["retentionPurge", () => retentionPurge()],
  ["retryPendingEmails", () => retryPendingEmails()],
  // Campagnes newsletter programmées ET approuvées : ne fait rien tant que l'envoi n'est pas activé (verrou inchangé).
  ["dispatchDueCampaigns", () => dispatchDueCampaigns()],
  ["prepareAutoCampaign", () => prepareAutoCampaign()],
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

export async function runMaintenance(meta: ScheduleRun) {
  await wakeDatabase();
  // Bail de 6 min (> maxDuration 300 s) : jamais deux maintenances en parallèle.
  const run = await withLease("maintenance", 6 * 60_000, async () => {
    const results: Record<string, unknown> = {};
    for (const [name, fn] of TASKS) {
      try {
        results[name] = await fn();
      } catch (e) {
        results[name] = { error: (e as Error).message };
        logger.error({ err: e, task: name }, "Tâche de maintenance en échec");
      }
    }
    return results;
  });
  if (run.skipped) logger.warn({ schedule: meta.name, executionId: meta.executionId }, "Maintenance déjà en cours : exécution ignorée");
  else logger.info({ schedule: meta.name, executionId: meta.executionId, results: run.result }, "Maintenance planifiée");
}
