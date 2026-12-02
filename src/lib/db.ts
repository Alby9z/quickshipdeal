import { PrismaClient } from "@prisma/client";
import { resolveDatabaseUrls } from "./db-url";

// Neon met la base en veille quand le site est calme : le réveil peut dépasser les 5 s
// d'attente par défaut de Prisma. On laisse 15 s, sauf si l'URL fixe déjà sa propre valeur.
export function withConnectTimeout(url: string | undefined) {
  if (url && /^postgres(ql)?:\/\//.test(url) && !/[?&]connect_timeout=/.test(url)) {
    return `${url}${url.includes("?") ? "&" : "?"}connect_timeout=15`;
  }
  return url;
}

// Connexions (lib/db-url.ts) :
// - Preview isolée (PREVIEW_DB_ISOLATED=1) : base neondb_preview, rôle qsd_preview, jamais la production ;
// - sinon base Europe (intégration Neon, préfixe DATABASE_EU) ; à l'exécution, rôle limité
//   qsd_app (DATABASE_APP_ROLE=qsd_app) ou DATABASE_APP_URL. Les migrations du build
//   (scripts/vercel-build.sh) restent sur le rôle propriétaire.
const urls = resolveDatabaseUrls();
if (urls.owner) process.env.DATABASE_URL = withConnectTimeout(urls.owner);
const runtimeUrl = urls.runtime && urls.runtime !== urls.owner ? withConnectTimeout(urls.runtime) : undefined;

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.APP_ENV === "development" ? ["warn", "error"] : ["error"],
    ...(runtimeUrl ? { datasourceUrl: runtimeUrl } : {}),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
