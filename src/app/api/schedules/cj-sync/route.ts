import { handleSchedule } from "@vercel/schedules";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { syncCjProducts } from "@/modules/suppliers/cj-sync";
import { recheckPublishedBatch } from "@/modules/suppliers/cj-curated-import";
import { notifyAdmins } from "@/modules/audit/service";
import { refreshUsdToEurRate } from "@/modules/suppliers/fx-rate";

/**
 * Synchronisation planifiée des produits CJ (prix d'achat, stocks, produits retirés), toutes les heures,
 * suivie d'un recontrôle de marge (transport CJ réel) de quelques produits publiés.
 * Aucun prix n'est modifié et aucun produit n'est dépublié automatiquement : les écarts sont signalés.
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
  // Taux USD → EUR (BCE) avant la synchro ; en cas d'échec, le dernier taux enregistré reste utilisé.
  const fx = await refreshUsdToEurRate().catch((e: Error) => ({ status: "error" as const, reason: e.message }));
  if (fx.status !== "recent") logger.info({ schedule: meta.name, fx }, "Taux USD → EUR");
  const r = await syncCjProducts({ limit: 200, budgetMs: 190_000, minIntervalMs: 50 * 60_000 });
  logger.info({ schedule: meta.name, executionId: meta.executionId, ...r }, "Synchronisation CJ planifiée");
  const supplier = await db.supplier.findFirst({ where: { type: "CJDROPSHIPPING", deletedAt: null, isEnabled: true }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (r.status === "done" && supplier) {
    const m = await recheckPublishedBatch(supplier.id, 70_000, (id, reason) =>
      notifyAdmins({ level: "warning", type: "supplier_margin_check", title: "Produit CJ à vérifier", body: `${reason}. Le produit reste en ligne : décidez dans l'administration (prix, dépublication).`, link: `/admin/produits/${id}` }),
    );
    logger.info({ schedule: meta.name, ...m }, "Recontrôle des marges CJ");
  }
});
