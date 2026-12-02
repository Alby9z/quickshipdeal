/**
 * Choix des connexions à la base, selon l'environnement (aucune URL n'est journalisée).
 *
 * - Preview avec PREVIEW_DATABASE_URL : base de preview DÉDIÉE (neondb_preview, rôle qsd_preview),
 *   pour l'exécution comme pour les migrations. Les variables DATABASE_EU_* (production) sont ignorées.
 * - Sinon : base de l'intégration Neon (DATABASE_EU_*), migrations avec le rôle propriétaire ;
 *   à l'exécution, rôle limité DATABASE_APP_URL s'il est défini.
 */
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

export function isIsolatedPreview(env: Env = process.env) {
  return env.VERCEL_ENV === "preview" && Boolean(env.PREVIEW_DATABASE_URL?.trim());
}

export function resolveDatabaseUrls(env: Env = process.env): { runtime?: string; owner?: string; direct?: string; isolatedPreview: boolean } {
  if (isIsolatedPreview(env)) {
    const url = env.PREVIEW_DATABASE_URL!.trim();
    // Garde-fou : une preview « isolée » ne doit jamais viser la base de production.
    if (databaseName(url) === PRODUCTION_DATABASE_NAME) throw new Error("PREVIEW_DATABASE_URL vise la base de production : refusé.");
    return { runtime: url, owner: url, direct: url, isolatedPreview: true };
  }
  const owner = env.DATABASE_EU_DATABASE_URL ?? env.DATABASE_EU_URL ?? env.DATABASE_URL;
  const direct = env.DATABASE_EU_DATABASE_URL_UNPOOLED ?? env.DATABASE_EU_URL_UNPOOLED ?? env.DIRECT_URL ?? env.DATABASE_URL_UNPOOLED ?? owner;
  const app = env.DATABASE_APP_URL?.trim();
  return { runtime: app || owner, owner, direct, isolatedPreview: false };
}
