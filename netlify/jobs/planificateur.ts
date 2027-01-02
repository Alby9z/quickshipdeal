import { randomUUID } from "node:crypto";
import { jobsEnabled, jobsForHour } from "../../src/modules/schedules/netlify";

/** Toutes les heures à :07 : confie les tâches du moment à la fonction d'arrière-plan. */
export default async () => {
  if (!jobsEnabled()) {
    console.log("Tâches planifiées désactivées (SCHEDULED_JOBS_ENABLED / JOBS_SECRET).");
    return;
  }
  const results = await Promise.allSettled(
    jobsForHour(new Date().getUTCHours()).map(async (job) => {
      const res = await fetch(`${process.env.URL}/.netlify/functions/tache-background?job=${job}`, {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.JOBS_SECRET}`, "x-execution-id": randomUUID() },
      });
      if (!res.ok) throw new Error(`${job} : HTTP ${res.status}`);
    }),
  );
  for (const r of results) if (r.status === "rejected") console.error("Lancement en échec :", (r.reason as Error).message);
};

export const config = { schedule: "7 * * * *" };
