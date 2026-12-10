import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Accès aux routes de diagnostic (/api/diagnostic/*) :
 * - uniquement sur un déploiement Preview (404 en production comme en local) ;
 * - clé transmise dans l'en-tête `x-diagnostic-key`, jamais dans l'URL : une URL finit dans les journaux
 *   Vercel, l'historique du navigateur et les en-têtes Referer ;
 * - seule l'empreinte SHA-256 de la clé figure dans le code, comparée à temps constant.
 * Toute erreur répond 404, comme une route inexistante.
 */
export const DIAGNOSTIC_HEADER = "x-diagnostic-key";

export function diagnosticAllowed(req: Request, keySha256Hex: string, vercelEnv = process.env.VERCEL_ENV): boolean {
  if (vercelEnv !== "preview") return false;
  const key = req.headers.get(DIAGNOSTIC_HEADER);
  if (!key) return false;
  const a = createHash("sha256").update(key).digest();
  const b = Buffer.from(keySha256Hex, "hex");
  return b.length === 32 && a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Empreinte SHA-256 de la clé commune à toutes les routes de diagnostic (renouvelée le 06/12/2026).
 * La clé elle-même n'est jamais dans le dépôt.
 */
export const DIAGNOSTIC_KEY_SHA256 = "4e18090c59685f335aba3266c1ee65cbba07279343dc360b1b9dacaa55ab2122";
