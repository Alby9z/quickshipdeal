import { redis } from "./redis";
import { db } from "./db";
import { clientIpHeaders } from "./hosting";

const memory = new Map<string, { count: number; resetAt: number }>();

/**
 * Limitation de débit à fenêtre fixe, partagée entre toutes les instances :
 * Redis s'il est configuré, sinon la table rateLimit de la base (Vercel lance plusieurs
 * instances : un compteur purement mémoire serait contournable). Mémoire en dernier recours.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const r = redis();
  const fullKey = `rl:${key}`;
  if (r) {
    try {
      const count = await r.incr(fullKey);
      if (count === 1) await r.expire(fullKey, windowSeconds);
      return { ok: count <= limit, remaining: Math.max(0, limit - count) };
    } catch {
      // Redis indisponible : on retombe sur la mémoire plutôt que de bloquer le site.
    }
  }
  try {
    const now = Date.now();
    const windowStart = now - windowSeconds * 1000;
    // Clé préfixée « app: » : n'interfère pas avec les compteurs de Better Auth (même table).
    const rows = await db.$queryRaw<{ count: number }[]>`
      INSERT INTO "rateLimit" ("id", "key", "count", "lastRequest") VALUES (gen_random_uuid()::text, ${"app:" + fullKey}, 1, ${BigInt(now)})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "rateLimit"."lastRequest" < ${BigInt(windowStart)} THEN 1 ELSE "rateLimit"."count" + 1 END,
        "lastRequest" = CASE WHEN "rateLimit"."lastRequest" < ${BigInt(windowStart)} THEN ${BigInt(now)} ELSE "rateLimit"."lastRequest" END
      RETURNING "count"`;
    const count = Number(rows[0]?.count ?? 1);
    return { ok: count <= limit, remaining: Math.max(0, limit - count) };
  } catch {
    // Base indisponible : compteur mémoire plutôt que de bloquer le site.
  }
  const now = Date.now();
  const entry = memory.get(fullKey);
  if (!entry || entry.resetAt < now) {
    memory.set(fullKey, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { ok: true, remaining: limit - 1 };
  }
  entry.count++;
  return { ok: entry.count <= limit, remaining: Math.max(0, limit - entry.count) };
}

export function clientIp(headers: Headers): string {
  for (const name of clientIpHeaders()) {
    const ip = headers.get(name)?.split(",")[0]?.trim();
    if (ip) return ip;
  }
  return "unknown";
}
