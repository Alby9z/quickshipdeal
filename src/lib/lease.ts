import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Verrou applicatif court (« bail ») stocké dans AppSetting sous la clé `lease:<nom>`.
 * Empêche deux exécutions simultanées d'une même tâche planifiée (déclenchement manuel pendant
 * l'exécution automatique, nouvelle tentative du planificateur, chevauchement après un réveil lent
 * de la base). Fonctionne derrière le pooler Neon, contrairement aux verrous consultatifs de session.
 * Le bail expire seul après `ttlMs` : une exécution interrompue ne bloque jamais la suivante.
 */
export async function acquireLease(name: string, ttlMs: number): Promise<string | null> {
  const id = randomUUID();
  const until = new Date(Date.now() + ttlMs).toISOString();
  const rows = await db.$queryRaw<{ key: string }[]>`
    INSERT INTO "AppSetting" ("key", "value", "updatedAt")
    VALUES (${`lease:${name}`}, jsonb_build_object('id', ${id}::text, 'until', ${until}::text), now())
    ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = now()
    WHERE ("AppSetting"."value"->>'until')::timestamptz < now()
    RETURNING "key"`;
  return rows.length ? id : null;
}

/** Libère le bail, seulement s'il nous appartient encore. */
export async function releaseLease(name: string, id: string): Promise<void> {
  await db.$executeRaw`DELETE FROM "AppSetting" WHERE "key" = ${`lease:${name}`} AND "value"->>'id' = ${id}`;
}

/** Exécute `fn` sous bail ; retourne `{ skipped: true }` si une autre exécution le détient. */
export async function withLease<T>(name: string, ttlMs: number, fn: () => Promise<T>): Promise<{ skipped: true } | { skipped: false; result: T }> {
  const id = await acquireLease(name, ttlMs);
  if (!id) return { skipped: true };
  try {
    return { skipped: false, result: await fn() };
  } finally {
    await releaseLease(name, id).catch(() => undefined);
  }
}
