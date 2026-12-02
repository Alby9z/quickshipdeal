/**
 * Choix des connexions à la base, selon l'environnement (aucune URL n'est journalisée).
 *
 * - Preview isolée (PREVIEW_DB_ISOLATED=1, rôles gérés) : base neondb_preview avec le rôle qsd_preview,
 *   pour l'exécution comme pour les migrations ; la base de production n'est jamais utilisée.
 * - Sinon : base de l'intégration Neon (DATABASE_EU_*), migrations avec le rôle propriétaire ; à l'exécution,
 *   rôle limité : DATABASE_APP_URL, ou qsd_app si DATABASE_APP_ROLE=qsd_app (rôles gérés).
 */
import { PREVIEW_DATABASE_NAME, rolesManaged, urlForRole } from "./db-roles";

type Env = Record<string, string | undefined>;

export const PRODUCTION_DATABASE_NAME = "neondb";

export function databaseName(url: string | undefined) {
  if (!url) return null;
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, "")) || null;
  } catch {
    return null;
  }
}

/** Connexions du rôle propriétaire (intégration Neon) : poolée et directe. */
export function ownerUrls(env: Env = process.env) {
  const pooled = env.DATABASE_EU_DATABASE_URL ?? env.DATABASE_EU_URL ?? env.DATABASE_URL;
  const direct = env.DATABASE_EU_DATABASE_URL_UNPOOLED ?? env.DATABASE_EU_URL_UNPOOLED ?? env.DIRECT_URL ?? env.DATABASE_URL_UNPOOLED ?? pooled;
  return { pooled, direct };
}

export function isIsolatedPreview(env: Env = process.env) {
  return env.VERCEL_ENV === "preview" && env.PREVIEW_DB_ISOLATED === "1";
}

export function resolveDatabaseUrls(env: Env = process.env): { runtime?: string; owner?: string; direct?: string; isolatedPreview: boolean } {
  const { pooled, direct } = ownerUrls(env);
  if (isIsolatedPreview(env)) {
    if (!rolesManaged(env) || !direct) throw new Error("PREVIEW_DB_ISOLATED=1 exige DB_ROLES_MANAGED=1 et la base Neon configurée.");
    const url = urlForRole(direct, "qsd_preview", env, PREVIEW_DATABASE_NAME);
    if (databaseName(url) === PRODUCTION_DATABASE_NAME) throw new Error("La preview viserait la base de production : refusé.");
    return { runtime: url, owner: url, direct: url, isolatedPreview: true };
  }
  const app = env.DATABASE_APP_URL?.trim() || (env.DATABASE_APP_ROLE === "qsd_app" && rolesManaged(env) && pooled ? urlForRole(pooled, "qsd_app", env) : undefined);
  return { runtime: app || pooled, owner: pooled, direct, isolatedPreview: false };
}

/** Lecture seule de la PRODUCTION pour le diagnostic : qsd_audit_ro si les rôles sont gérés. */
export function auditDatabaseUrl(env: Env = process.env) {
  if (env.AUDIT_DATABASE_URL?.trim()) return env.AUDIT_DATABASE_URL.trim();
  const { pooled } = ownerUrls(env);
  return rolesManaged(env) && pooled ? urlForRole(pooled, "qsd_audit_ro", env) : undefined;
}
