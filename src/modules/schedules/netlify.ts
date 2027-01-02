import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Planification sur Netlify : une seule fonction planifiée, toutes les heures, lance les tâches voulues
 * en arrière-plan (15 min maximum chacune).
 *
 * Rythme volontairement plus lent que sur Vercel : chaque passage réveille la base Neon (100 h de calcul
 * par mois sur l'offre gratuite) et consomme les crédits Netlify (300 par mois sur l'offre gratuite).
 * Heures en UTC.
 */
export const JOBS = ["maintenance", "cj-sync", "cj-enrichissement", "aliexpress-sync"] as const;
export type JobName = (typeof JOBS)[number];

export function jobsForHour(utcHour: number): JobName[] {
  const jobs: JobName[] = ["maintenance"];
  // Une seule synchro CJ, longue (10 min), le matin avant l'ouverture : 4 h 07 à Paris en hiver, 5 h 07 en été.
  if (utcHour === 3) jobs.push("cj-sync");
  // Nouveaux produits (brouillons) : une heure après la synchro, seulement si la recherche est activée.
  if (utcHour === 4) jobs.push("cj-enrichissement");
  if (utcHour === 21) jobs.push("aliexpress-sync");
  return jobs;
}

export function isJobName(v: string | null): v is JobName {
  return JOBS.includes(v as JobName);
}

/** Les tâches ne tournent que si elles sont activées explicitement : jamais en double avec l'ancien hébergeur. */
export function jobsEnabled(env: Record<string, string | undefined> = process.env) {
  return env.SCHEDULED_JOBS_ENABLED === "1" && (env.JOBS_SECRET ?? "").length >= 32;
}

/** Les fonctions d'arrière-plan ont une URL publique : elles exigent le secret partagé. */
export function jobAuthorized(authorization: string | null, secret: string | undefined) {
  if (!secret || secret.length < 32 || !authorization) return false;
  const h = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(h(authorization), h(`Bearer ${secret}`));
}
