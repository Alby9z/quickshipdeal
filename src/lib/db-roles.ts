import { createHmac } from "node:crypto";

/**
 * Rôles PostgreSQL gérés par l'application (DB_ROLES_MANAGED=1) :
 * - qsd_app      : exécution en production, lignes seulement (pas de DDL, pas de TRUNCATE) ;
 * - qsd_audit_ro : lecture seule, sans les tables de secrets (diagnostic) ;
 * - qsd_preview  : propriétaire de la base neondb_preview, AUCUN droit sur la base de production.
 *
 * Leurs mots de passe ne sont stockés nulle part : ils sont dérivés (HMAC-SHA256) d'un secret déjà
 * présent dans Vercel (DB_ROLES_SECRET, sinon BETTER_AUTH_SECRET), synchronisés au build par le rôle
 * propriétaire (scripts/sync-db-roles.ts) et recalculés à l'exécution. Personne n'a à les manipuler.
 */
export const MANAGED_ROLES = ["qsd_app", "qsd_audit_ro", "qsd_preview"] as const;
export type ManagedRole = (typeof MANAGED_ROLES)[number];
export const PREVIEW_DATABASE_NAME = "neondb_preview";

type Env = Record<string, string | undefined>;

export function rolesManaged(env: Env = process.env) {
  return env.DB_ROLES_MANAGED === "1";
}

export function derivedPassword(role: ManagedRole, env: Env = process.env) {
  const secret = (env.DB_ROLES_SECRET || env.BETTER_AUTH_SECRET || "").trim();
  if (secret.length < 16) throw new Error("Secret de dérivation des rôles absent (DB_ROLES_SECRET ou BETTER_AUTH_SECRET).");
  return createHmac("sha256", secret).update(`neon-role:v1:${role}`).digest("base64url");
}

/** Même serveur que l'URL donnée, avec l'utilisateur, le mot de passe (et éventuellement la base) remplacés. */
export function urlForRole(baseUrl: string, role: ManagedRole, env: Env = process.env, database?: string) {
  const u = new URL(baseUrl);
  u.username = role;
  u.password = derivedPassword(role, env);
  if (database) u.pathname = `/${database}`;
  return u.toString();
}
