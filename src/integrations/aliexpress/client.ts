import "server-only";
import { createHmac } from "node:crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { NotConfiguredError } from "@/lib/errors";
import { decryptSecret, encryptSecret } from "@/lib/secret-box";
import { aeSign } from "./sign";

/**
 * Client de l'API officielle AliExpress Dropshipping (AliExpress Open Platform).
 * Documentation : https://openservice.aliexpress.com (rubrique « Dropshipping »).
 *
 * - Appels système (jetons) : POST https://api-sg.aliexpress.com/rest/<chemin> ;
 *   appels métier (aliexpress.ds.*) : POST https://api-sg.aliexpress.com/sync avec le paramètre `method`.
 * - Signature HMAC-SHA256 avec l'App Secret (voir sign.ts).
 * - Autorisation OAuth du compte acheteur AliExpress de QuickShipDeals : jeton d'accès + jeton de
 *   rafraîchissement, stockés CHIFFRÉS dans IntegrationToken (provider « aliexpress »), jamais journalisés
 *   ni envoyés au navigateur. L'App Secret ne quitte jamais les variables d'environnement du serveur.
 * - Appels sérialisés (≥ 250 ms d'écart) et nouvelles tentatives sur les erreurs passagères.
 */
const GATEWAY = "https://api-sg.aliexpress.com";
export const AE_PROVIDER = "aliexpress";
const MIN_INTERVAL_MS = 250;
const TIMEOUT_MS = 20_000;
const REFRESH_BEFORE_MS = 30 * 60_000;

export class AliExpressApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly transient = false,
  ) {
    super(message);
    this.name = "AliExpressApiError";
  }
}

/** Codes signalant un jeton invalide ou expiré (une nouvelle tentative après rafraîchissement). */
const AUTH_CODES = new Set(["IllegalAccessToken", "InvalidSession", "MissingSession", "IllegalRefreshToken", "27"]);
/** Codes passagers : limite de fréquence, indisponibilité du service. */
export function isTransientAeCode(code: string | undefined) {
  if (!code) return false;
  return /^(ApiCallLimit|AppCallLimit|SYSTEM_ERROR|ServiceUnavailable|isp\.|7$|15$)/i.test(code);
}

export function aliexpressConfigured() {
  const e = env();
  return Boolean(e.ALIEXPRESS_APP_KEY && e.ALIEXPRESS_APP_SECRET);
}

function credentials() {
  const e = env();
  if (!e.ALIEXPRESS_APP_KEY || !e.ALIEXPRESS_APP_SECRET) throw new NotConfiguredError("L'API AliExpress (ALIEXPRESS_APP_KEY / ALIEXPRESS_APP_SECRET)");
  return { appKey: e.ALIEXPRESS_APP_KEY, appSecret: e.ALIEXPRESS_APP_SECRET };
}

// ─────────── Limitation de débit (par instance) ───────────
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    try {
      return await fn();
    } finally {
      lastCall = Date.now();
    }
  });
  queue = run.catch(() => undefined);
  return run;
}

export type AeJson = Record<string, unknown>;

/** Erreur renvoyée par la passerelle (deux formats : error_response, ou code/message à la racine). */
export function aeErrorOf(data: AeJson): { code: string; message: string } | null {
  const er = data.error_response as { code?: string | number; msg?: string; sub_msg?: string; sub_code?: string } | undefined;
  if (er) return { code: String(er.sub_code || er.code || "error"), message: er.sub_msg || er.msg || "Erreur AliExpress" };
  if (data.code !== undefined && String(data.code) !== "0" && !data.access_token) {
    return { code: String(data.code), message: String(data.message ?? data.msg ?? "Erreur AliExpress") };
  }
  return null;
}

async function post(url: string, params: Record<string, string>): Promise<AeJson> {
  return throttled(async () => {
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8", Accept: "application/json" },
        body: new URLSearchParams(params).toString(),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (e) {
      throw new AliExpressApiError(`AliExpress injoignable : ${(e as Error).message}`, undefined, true);
    }
    if (res.status >= 500 || res.status === 429) throw new AliExpressApiError(`AliExpress indisponible (HTTP ${res.status})`, String(res.status), true);
    try {
      return (await res.json()) as AeJson;
    } catch {
      throw new AliExpressApiError(`Réponse AliExpress illisible (HTTP ${res.status})`);
    }
  });
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 3, delayMs = 1_500): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= attempts || !(e instanceof AliExpressApiError) || !e.transient) throw e;
      await new Promise((r) => setTimeout(r, delayMs * i));
    }
  }
}

function baseParams(appKey: string): Record<string, string> {
  return { app_key: appKey, timestamp: String(Date.now()), sign_method: "sha256" };
}

/** Appel système (jetons OAuth). */
async function systemCall(path: string, params: Record<string, string>): Promise<AeJson> {
  const { appKey, appSecret } = credentials();
  const p: Record<string, string> = { ...baseParams(appKey), ...params };
  p.sign = aeSign(appSecret, p, path, hmac);
  const data = await withRetry(() => post(`${GATEWAY}/rest${path}`, p));
  const err = aeErrorOf(data);
  if (err) throw new AliExpressApiError(err.message, err.code, isTransientAeCode(err.code));
  return data;
}

function hmac(secret: string, text: string) {
  return createHmac("sha256", secret).update(text, "utf8").digest("hex");
}

// ─────────── OAuth ───────────

/** Adresse d'autorisation : l'administrateur s'y connecte avec le compte AliExpress de QuickShipDeals. */
export function aliexpressAuthorizeUrl(redirectUri: string, state: string) {
  const { appKey } = credentials();
  const u = new URL(`${GATEWAY}/oauth/authorize`);
  u.search = new URLSearchParams({ response_type: "code", force_auth: "true", redirect_uri: redirectUri, client_id: appKey, state }).toString();
  return u.toString();
}

type ParsedToken = { accessToken: string; refreshToken: string | null; accessExpiresAt: Date; refreshExpiresAt: Date | null; account: string | null };

/** Normalise la réponse de /auth/token/create ou /auth/token/refresh (dates absolues ou durées en secondes). */
export function parseAeToken(data: AeJson, now = Date.now()): ParsedToken {
  const str = (k: string) => (data[k] == null ? "" : String(data[k]));
  if (!str("access_token")) throw new AliExpressApiError(str("message") || "AliExpress n'a pas renvoyé de jeton d'accès", str("code") || undefined);
  const at = (absKey: string, relKey: string) => {
    const abs = Number(data[absKey]);
    if (abs > now) return new Date(abs);
    const rel = Number(data[relKey]);
    return rel > 0 ? new Date(now + rel * 1000) : null;
  };
  return {
    accessToken: str("access_token"),
    refreshToken: str("refresh_token") || null,
    accessExpiresAt: at("expire_time", "expires_in") ?? new Date(now + 24 * 3600_000),
    refreshExpiresAt: at("refresh_token_valid_time", "refresh_expires_in"),
    account: str("account") || str("user_nick") || str("havana_id") || str("user_id") || null,
  };
}

async function saveToken(t: ParsedToken) {
  const data = {
    accessToken: encryptSecret(t.accessToken),
    accessTokenExpiresAt: t.accessExpiresAt,
    refreshToken: t.refreshToken ? encryptSecret(t.refreshToken) : null,
    refreshTokenExpiresAt: t.refreshExpiresAt,
    accountId: t.account,
  };
  await db.integrationToken.upsert({ where: { provider: AE_PROVIDER }, create: { provider: AE_PROVIDER, ...data }, update: data });
}

/** Échange le code reçu au retour d'OAuth contre un jeton (enregistré chiffré). */
export async function exchangeAliExpressCode(code: string) {
  const t = parseAeToken(await systemCall("/auth/token/create", { code }));
  await saveToken(t);
  return { account: t.account, expiresAt: t.accessExpiresAt };
}

async function readToken() {
  const t = await db.integrationToken.findUnique({ where: { provider: AE_PROVIDER } });
  if (!t) return null;
  try {
    return { ...t, accessToken: decryptSecret(t.accessToken), refreshToken: t.refreshToken ? decryptSecret(t.refreshToken) : null };
  } catch {
    logger.warn("AliExpress : jeton stocké indéchiffrable, nouvelle autorisation nécessaire");
    return null;
  }
}

/** Jeton valable, rafraîchi si besoin. Sans autorisation : erreur explicite (reconnexion par l'administrateur). */
async function accessToken(force = false): Promise<string> {
  const t = await readToken();
  if (!t) throw new AliExpressApiError("Compte AliExpress non connecté : cliquez sur « Connecter le compte AliExpress » dans la fiche fournisseur.", "NOT_AUTHORIZED");
  if (!force && t.accessTokenExpiresAt.getTime() - Date.now() > REFRESH_BEFORE_MS) return t.accessToken;
  if (t.refreshToken && (!t.refreshTokenExpiresAt || t.refreshTokenExpiresAt.getTime() > Date.now())) {
    try {
      const fresh = parseAeToken(await systemCall("/auth/token/refresh", { refresh_token: t.refreshToken }));
      await saveToken({ ...fresh, refreshToken: fresh.refreshToken ?? t.refreshToken, refreshExpiresAt: fresh.refreshExpiresAt ?? t.refreshTokenExpiresAt, account: fresh.account ?? t.accountId });
      return fresh.accessToken;
    } catch (e) {
      logger.warn({ code: (e as AliExpressApiError).code }, "AliExpress : rafraîchissement du jeton refusé");
    }
  }
  if (t.accessTokenExpiresAt.getTime() > Date.now() && !force) return t.accessToken;
  throw new AliExpressApiError("Autorisation AliExpress expirée : reconnectez le compte AliExpress depuis la fiche fournisseur.", "TOKEN_EXPIRED");
}

/**
 * Appel métier signé (aliexpress.ds.*). Les paramètres objets sont envoyés en JSON.
 * Jeton refusé : une seule nouvelle tentative après rafraîchissement.
 */
export async function aeRequest(method: string, params: Record<string, string | number | object | undefined>): Promise<AeJson> {
  const { appKey, appSecret } = credentials();
  const flat: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") flat[k] = typeof v === "object" ? JSON.stringify(v) : String(v);
  const call = async (session: string) => {
    const p: Record<string, string> = { ...baseParams(appKey), method, session, ...flat };
    p.sign = aeSign(appSecret, p, "", hmac);
    const data = await withRetry(() => post(`${GATEWAY}/sync`, p));
    const err = aeErrorOf(data);
    if (err) throw new AliExpressApiError(err.message, err.code, isTransientAeCode(err.code));
    return data;
  };
  try {
    return await call(await accessToken());
  } catch (e) {
    if (e instanceof AliExpressApiError && e.code && AUTH_CODES.has(e.code)) return call(await accessToken(true));
    throw e;
  }
}

export async function aliexpressTokenInfo() {
  return db.integrationToken.findUnique({ where: { provider: AE_PROVIDER }, select: { accessTokenExpiresAt: true, refreshTokenExpiresAt: true, accountId: true, updatedAt: true } });
}

/** Oublie l'autorisation (déconnexion du compte AliExpress). */
export async function forgetAliExpressToken() {
  await db.integrationToken.deleteMany({ where: { provider: AE_PROVIDER } });
}
