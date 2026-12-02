import { PrismaClient } from "@prisma/client";

// Base Europe connectée avec le préfixe DATABASE_EU (intégration Neon) : prioritaire.
const euUrl = process.env.DATABASE_EU_DATABASE_URL ?? process.env.DATABASE_EU_URL;
if (euUrl) process.env.DATABASE_URL = euUrl;

// Neon met la base en veille quand le site est calme : le réveil peut dépasser les 5 s
// d'attente par défaut de Prisma. On laisse 15 s, sauf si l'URL fixe déjà sa propre valeur.
export function withConnectTimeout(url: string | undefined) {
  if (url && /^postgres(ql)?:\/\//.test(url) && !/[?&]connect_timeout=/.test(url)) {
    return `${url}${url.includes("?") ? "&" : "?"}connect_timeout=15`;
  }
  return url;
}
if (process.env.DATABASE_URL) process.env.DATABASE_URL = withConnectTimeout(process.env.DATABASE_URL);

// Rôle d'exécution limité (docs/sql/role-application.sql) : si DATABASE_APP_URL est défini,
// l'application lit et écrit avec ce rôle, sans droit sur le schéma. Les migrations du build
// (scripts/vercel-build.sh, prisma migrate) restent sur le rôle propriétaire via DATABASE_URL.
const runtimeUrl = withConnectTimeout(process.env.DATABASE_APP_URL);

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.APP_ENV === "development" ? ["warn", "error"] : ["error"],
    ...(runtimeUrl ? { datasourceUrl: runtimeUrl } : {}),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
