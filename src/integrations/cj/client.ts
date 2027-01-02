import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { NotConfiguredError } from "@/lib/errors";
import { decryptSecret, encryptSecret, isEncrypted } from "@/lib/secret-box";

/**
 * Client de l'API officielle CJdropshipping v2.0.
 * Documentation : https://developers.cjdropshipping.com/en/api/api2/api/auth.html
 *
 * - Authentification par la seule clé API (CJ_API_KEY) → jeton d'accès (180 jours par défaut),
 *   stocké côté serveur dans IntegrationToken, renouvelé avec le jeton de rafraîchissement.
 * - Limite CJ : 1 requête/seconde pour un compte de niveau 0-1 → les appels sont sérialisés.
 * - Aucune clé ni aucun jeton n'est journalisé ou renvoyé au navigateur.
 */
const BASE_URL = "https://developers.cjdropshipping.com/api2.0/v1";
const PROVIDER = "cjdropshipping";
const MIN_INTERVAL_MS = 1100;
const TIMEOUT_MS = 20_000;

type Envelope<T> = { code: number; result: boolean; message: string; data: T; requestId?: string; success?: boolean };

export class CjApiError extends Error {
  constructor(
    message: string,
    public readonly code?: number,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "CjApiError";
  }
}

/** Codes CJ signalant un jeton invalide ou expiré. */
const AUTH_ERRORS = new Set([1600001, 1600003]);

export function cjConfigured() {
  return Boolean(env().CJ_API_KEY);
}

// ─────────── Limitation de débit (par instance) ───────────
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    // Compté au départ de chaque appel : la limite CJ porte sur le nombre d'appels lancés par seconde.
    lastCall = Date.now();
    return fn();
  });
  queue = run.catch(() => undefined);
  return run;
}

type RawOptions = { method?: "GET" | "POST" | "PATCH"; query?: Record<string, string | number | undefined | (string | number)[]>; body?: unknown; token?: string };

async function raw<T>(path: string, { method = "GET", query, body, token }: RawOptions = {}): Promise<T> {
  const url = new URL(BASE_URL + path);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v === undefined || v === "") continue;
    for (const one of Array.isArray(v) ? v : [v]) url.searchParams.append(k, String(one));
  }
  return throttled(async () => {
    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", ...(token ? { "CJ-Access-Token": token } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (e) {
      throw new CjApiError(`CJ injoignable : ${(e as Error).message}`);
    }
    let json: Envelope<T> | null = null;
    try {
      json = (await res.json()) as Envelope<T>;
    } catch {
      throw new CjApiError(`Réponse CJ illisible (HTTP ${res.status})`);
    }
    if (!res.ok || !json || json.result === false || (json.code !== undefined && json.code !== 200)) {
      throw new CjApiError(json?.message || `Erreur CJ (HTTP ${res.status})`, json?.code, json?.requestId);
    }
    return json.data;
  });
}

// ─────────── Jetons ───────────
type TokenData = {
  openId?: number | string;
  accessToken: string;
  accessTokenExpiryDate?: string;
  refreshToken?: string;
  refreshTokenExpiryDate?: string;
};

function parseExpiry(v: string | undefined, fallbackDays: number) {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : new Date(Date.now() + fallbackDays * 86_400_000);
}

async function saveToken(t: TokenData) {
  const data = {
    accessToken: encryptSecret(t.accessToken),
    accessTokenExpiresAt: parseExpiry(t.accessTokenExpiryDate, 7),
    refreshToken: t.refreshToken ? encryptSecret(t.refreshToken) : null,
    refreshTokenExpiresAt: t.refreshToken ? parseExpiry(t.refreshTokenExpiryDate, 30) : null,
    accountId: t.openId != null ? String(t.openId) : null,
  };
  await db.integrationToken.upsert({ where: { provider: PROVIDER }, create: { provider: PROVIDER, ...data }, update: data });
  return t.accessToken;
}

type StoredToken = { accessToken: string; accessTokenExpiresAt: Date; refreshToken: string | null; refreshTokenExpiresAt: Date | null };

/**
 * Jeton stocké, déchiffré. Un ancien jeton en clair est rechiffré sur place (compatibilité).
 * Un jeton indéchiffrable (clé de chiffrement changée) est traité comme absent : une nouvelle
 * authentification avec la clé API le remplace, sans jamais l'afficher ni le journaliser.
 */
async function readStoredToken(): Promise<StoredToken | null> {
  const t = await db.integrationToken.findUnique({ where: { provider: PROVIDER } });
  if (!t) return null;
  try {
    const plain = { ...t, accessToken: decryptSecret(t.accessToken), refreshToken: t.refreshToken ? decryptSecret(t.refreshToken) : null };
    if (!isEncrypted(t.accessToken) || (t.refreshToken && !isEncrypted(t.refreshToken))) {
      await db.integrationToken
        .updateMany({
          where: { provider: PROVIDER, accessToken: t.accessToken },
          data: { accessToken: encryptSecret(plain.accessToken), refreshToken: plain.refreshToken ? encryptSecret(plain.refreshToken) : null },
        })
        .catch((e: Error) => logger.warn({ err: e.message }, "CJ : rechiffrement du jeton reporté"));
    }
    return plain;
  } catch {
    logger.warn("CJ : jeton stocké indéchiffrable (clé de chiffrement différente), nouvelle authentification");
    return null;
  }
}

async function requestNewToken() {
  const apiKey = env().CJ_API_KEY;
  if (!apiKey) throw new NotConfiguredError("L'API CJdropshipping (CJ_API_KEY)");
  const data = await raw<TokenData>("/authentication/getAccessToken", { method: "POST", body: { apiKey } });
  if (!data?.accessToken) throw new CjApiError("CJ n'a pas renvoyé de jeton d'accès");
  return saveToken(data);
}

const MARGIN_MS = 60 * 60 * 1000;

/** Jeton valide : depuis la base, sinon renouvelé, sinon redemandé avec la clé API. */
async function accessToken(force = false): Promise<string> {
  if (!force) {
    const t = await readStoredToken();
    if (t && t.accessTokenExpiresAt.getTime() > Date.now() + MARGIN_MS) return t.accessToken;
    if (t?.refreshToken && t.refreshTokenExpiresAt && t.refreshTokenExpiresAt.getTime() > Date.now() + MARGIN_MS) {
      try {
        const data = await raw<TokenData>("/authentication/refreshAccessToken", { method: "POST", body: { refreshToken: t.refreshToken } });
        if (data?.accessToken) return saveToken(data);
      } catch (e) {
        logger.warn({ code: (e as CjApiError).code }, "CJ : renouvellement du jeton refusé, nouvelle authentification");
      }
    }
  }
  return requestNewToken();
}

/** Appel authentifié ; en cas de jeton refusé, une seule nouvelle tentative avec un jeton neuf. */
export async function cjRequest<T>(path: string, opts: Omit<RawOptions, "token"> = {}): Promise<T> {
  try {
    return await raw<T>(path, { ...opts, token: await accessToken() });
  } catch (e) {
    if (e instanceof CjApiError && e.code !== undefined && AUTH_ERRORS.has(e.code)) {
      return raw<T>(path, { ...opts, token: await accessToken(true) });
    }
    throw e;
  }
}

/**
 * Redemande un jeton avec la clé API actuelle. L'ancien jeton n'est remplacé qu'en cas de succès :
 * un échec (CJ injoignable, limite de fréquence) ne coupe pas une connexion qui fonctionnait.
 */
export async function renewCjToken() {
  await requestNewToken();
}

/** Oublie le jeton stocké (ex. après changement de clé API). */
export async function resetCjToken() {
  await db.integrationToken.deleteMany({ where: { provider: PROVIDER } });
}

export async function cjTokenInfo() {
  const t = await db.integrationToken.findUnique({ where: { provider: PROVIDER }, select: { accessTokenExpiresAt: true, accountId: true, updatedAt: true } });
  return t;
}
