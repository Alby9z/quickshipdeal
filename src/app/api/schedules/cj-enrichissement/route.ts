import { handleSchedule } from "@vercel/schedules";
import { runCjEnrichissement } from "@/modules/schedules/cj-enrichissement";

/**
 * Déclencheur Vercel de la tâche planifiée (logique : src/modules/schedules/cj-enrichissement.ts).
 * Fonction privée : déclencheur `schedule/v1beta` dans vercel.json, pas d'URL publique.
 * Sur Netlify, la même logique est lancée par netlify/jobs (voir docs/netlify.md).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 800;
// Même région que la base Neon (Francfort).
export const preferredRegion = "fra1";

export const POST = handleSchedule((m) => runCjEnrichissement(m));
