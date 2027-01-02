import { logger } from "../../src/lib/logger";
import { isJobName, jobAuthorized, jobsEnabled, type JobName } from "../../src/modules/schedules/netlify";
import type { ScheduleRun } from "../../src/modules/schedules/types";

const RUN: Record<JobName, (meta: ScheduleRun) => Promise<unknown>> = {
  maintenance: async (m) => (await import("../../src/modules/schedules/maintenance")).runMaintenance(m),
  "cj-sync": async (m) => (await import("../../src/modules/schedules/cj-sync")).runCjSync(m, { limit: 800, budgetMs: 750_000 }),
  "cj-enrichissement": async (m) => (await import("../../src/modules/schedules/cj-enrichissement")).runCjEnrichissement(m, { budgetMs: 360_000, maxImports: 30 }),
  "cj-transport": async () => (await import("../../src/lib/lease")).withLease("cj-transport", 15 * 60_000, async () => (await import("../../src/modules/suppliers/cj-freight")).refreshCjFreight({ budgetMs: 780_000 })),
  "aliexpress-sync": async (m) => (await import("../../src/modules/schedules/aliexpress-sync")).runAliExpressSync(m),
};

/** Fonction d'arrière-plan (suffixe « -background », 15 min maximum). Une erreur n'est pas relancée par Netlify : la tâche repasse plus tard. */
export default async (req: Request) => {
  if (!jobsEnabled() || !jobAuthorized(req.headers.get("authorization"), process.env.JOBS_SECRET)) return;
  const job = new URL(req.url).searchParams.get("job");
  if (!isJobName(job)) return;
  try {
    await RUN[job]({ name: job, executionId: req.headers.get("x-execution-id") ?? undefined });
  } catch (err) {
    logger.error({ err, job }, "Tâche planifiée en échec");
  }
};
