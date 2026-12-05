/**
 * Choix des connexions à la base, selon l'environnement (aucune URL n'est journalisée).
 *
 * - Preview (VERCEL_ENV=preview) : branche Neon `preview` dédiée, via PREVIEW_DATABASE_URL (exécution,
 *   rôle limité) et PREVIEW_DATABASE_URL_UNPOOLED (migrations et seed). Ces rôles n'existent que sur la
 *   branche preview : ils ne peuvent pas se connecter à la production. Si ces variables manquent, la preview
 *   REFUSE de démarrer plutôt que de retomber sur la base de production.
 * - Sinon : base de l'intégration Neon (DATABASE_EU_*), migrations avec le rôle propriétaire ; à l'exécution,
 *   rôle limité : DATABASE_APP_URL, ou qsd_app si DATABASE_APP_ROLE=qsd_app (rôles gérés).
 */
import { rolesManaged, urlForRole } from "./db-roles";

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

/** Identifiant d'endpoint Neon (ep-xxx) d'une URL, sans le suffixe « -pooler ». */
export function neonEndpoint(url: string | undefined) {
  if (!url) return null;
  try {
    return new URL(url).hostname.split(".")[0]?.replace(/-pooler$/, "") || null;
  } catch {
    return null;
  }
}

/** Endpoints Neon de production déclarés par l'intégration (DATABASE_EU_*), sans DATABASE_URL / DIRECT_URL. */
export function productionEndpoints(env: Env = process.env) {
  return [env.DATABASE_EU_DATABASE_URL, env.DATABASE_EU_URL, env.DATABASE_EU_DATABASE_URL_UNPOOLED, env.DATABASE_EU_URL_UNPOOLED]
    .map(neonEndpoint)
    .filter((e): e is string => Boolean(e));
}

/** Connexions de la branche Neon preview, ou null hors preview. Lève une erreur si la config est absente ou vise la production. */
export function previewBranchUrls(env: Env = process.env) {
  if (env.VERCEL_ENV !== "preview") return null;
  const runtime = env.PREVIEW_DATABASE_URL?.trim();
  const direct = env.PREVIEW_DATABASE_URL_UNPOOLED?.trim();
  if (!runtime || !direct) throw new Error("Preview : PREVIEW_DATABASE_URL et PREVIEW_DATABASE_URL_UNPOOLED (branche Neon preview) sont obligatoires ; la base de production n'est jamais utilisée.");
  // Endpoints de production connus : uniquement les variables de l'intégration Neon (DATABASE_EU_*), qui
  // peuvent être absentes en Preview. DATABASE_URL / DIRECT_URL ne comptent pas : en preview, le build et
  // l'application les remplissent eux-mêmes avec l'URL de la branche preview.
  const prodEndpoints = new Set(productionEndpoints(env));
  for (const url of [runtime, direct]) {
    const ep = neonEndpoint(url);
    if (!ep || prodEndpoints.has(ep)) throw new Error("Preview : l'URL de base pointe vers l'endpoint de production : refusé.");
    if (databaseName(url) === PRODUCTION_DATABASE_NAME) throw new Error("Preview : la base « neondb » est réservée à la production : refusé.");
  }
  return { runtime, direct };
}

export function resolveDatabaseUrls(env: Env = process.env): { runtime?: string; owner?: string; direct?: string; isolatedPreview: boolean } {
  const branch = previewBranchUrls(env);
  if (branch) return { runtime: branch.runtime, owner: branch.direct, direct: branch.direct, isolatedPreview: true };
  const { pooled, direct } = ownerUrls(env);
  const app = env.DATABASE_APP_URL?.trim() || (env.DATABASE_APP_ROLE === "qsd_app" && rolesManaged(env) && pooled ? urlForRole(pooled, "qsd_app", env) : undefined);
  return { runtime: app || pooled, owner: pooled, direct, isolatedPreview: false };
}

/** Lecture seule de la PRODUCTION pour le diagnostic : qsd_audit_ro si les rôles sont gérés. */
export function auditDatabaseUrl(env: Env = process.env) {
  // En preview, aucune connexion vers la production : le diagnostic lit la base de la preview.
  if (env.VERCEL_ENV === "preview") return undefined;
  if (env.AUDIT_DATABASE_URL?.trim()) return env.AUDIT_DATABASE_URL.trim();
  const { pooled } = ownerUrls(env);
  return rolesManaged(env) && pooled ? urlForRole(pooled, "qsd_audit_ro", env) : undefined;
}
