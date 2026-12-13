import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Accès aux routes de diagnostic (/api/diagnostic/*) :
 * - uniquement sur un déploiement Preview (404 en production comme en local) ;
 * - clé transmise dans l'en-tête `x-diagnostic-key`, jamais dans l'URL : une URL finit dans les journaux
 *   Vercel, l'historique du navigateur et les en-têtes Referer ;
 * - seule l'empreinte SHA-256 de la clé figure dans le code, comparée à temps constant.
 * Toute erreur répond 404, comme une route inexistante.
 */
export const DIAGNOSTIC_HEADER = "x-diagnostic-key";

/** Validité d'un jeton d'URL : 10 minutes. */
export const URL_TOKEN_TTL_S = 600;

/** Jeton d'URL « <unix>.<hmac> » : HMAC-SHA256(secret, unix), utilisable seulement pendant 10 minutes. */
export function diagnosticUrlToken(secret: string, unix = Math.floor(Date.now() / 1000)) {
  return `${unix}.${createHmac("sha256", secret).update(String(unix)).digest("hex")}`;
}

/**
 * Repli pour les outils qui ne peuvent pas envoyer d'en-tête : paramètre `t` = jeton d'URL éphémère
 * signé avec DIAGNOSTIC_URL_SECRET (variable Preview uniquement). Un jeton retrouvé plus tard dans
 * un journal a expiré ; le secret lui-même ne figure jamais dans une URL.
 */
export function urlTokenValid(token: string | null, secret: string | undefined, now = Math.floor(Date.now() / 1000)) {
  if (!token || !secret || secret.length < 32) return false;
  const [ts, mac] = token.split(".");
  const unix = Number(ts);
  if (!Number.isInteger(unix) || !mac || unix > now + 30 || now - unix > URL_TOKEN_TTL_S) return false;
  const a = Buffer.from(diagnosticUrlToken(secret, unix).split(".")[1] ?? "", "hex");
  const b = Buffer.from(mac, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function diagnosticAllowed(req: Request, keySha256Hex: string, vercelEnv = process.env.VERCEL_ENV, urlSecret = process.env.DIAGNOSTIC_URL_SECRET): boolean {
  if (vercelEnv !== "preview") return false;
  const key = req.headers.get(DIAGNOSTIC_HEADER);
  if (!key) return urlTokenValid(new URL(req.url).searchParams.get("t"), urlSecret);
  const a = createHash("sha256").update(key).digest();
  const b = Buffer.from(keySha256Hex, "hex");
  return b.length === 32 && a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Empreinte SHA-256 de la clé commune à toutes les routes de diagnostic (renouvelée le 06/12/2026).
 * La clé elle-même n'est jamais dans le dépôt.
 */
export const DIAGNOSTIC_KEY_SHA256 = "4e18090c59685f335aba3266c1ee65cbba07279343dc360b1b9dacaa55ab2122";
