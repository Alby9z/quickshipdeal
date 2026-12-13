import { PrismaClient } from "@prisma/client";
import { resolveDatabaseUrls } from "./db-url";
import { withConnectionParams, withDbRetry } from "./db-retry";
import { logger } from "./logger";

// Neon met la base en veille quand le site est calme : le réveil peut dépasser les 5 s
// d'attente par défaut de Prisma. Connexion 15 s et attente du pool 20 s (voir lib/db-retry.ts),
// sauf si l'URL fixe déjà ses propres valeurs.
export const withConnectTimeout = withConnectionParams;

// Connexions (lib/db-url.ts) :
// - Preview : branche Neon « preview » (PREVIEW_DATABASE_URL, rôle qsd_pv_app), jamais la production ;
// - sinon base Europe (intégration Neon, préfixe DATABASE_EU) ; à l'exécution, rôle limité
//   qsd_app (DATABASE_APP_ROLE=qsd_app) ou DATABASE_APP_URL. Les migrations du build
//   (scripts/vercel-build.sh) restent sur le rôle propriétaire.
const urls = resolveDatabaseUrls();
if (urls.owner) process.env.DATABASE_URL = withConnectTimeout(urls.owner);
const runtimeUrl = urls.runtime && urls.runtime !== urls.owner ? withConnectTimeout(urls.runtime) : undefined;

function createClient() {
  const client = new PrismaClient({
    log: process.env.APP_ENV === "development" ? ["warn", "error"] : ["error"],
    ...(runtimeUrl ? { datasourceUrl: runtimeUrl } : {}),
  });
  // Connexions mortes après la mise en veille de Neon : nouvel essai court (lectures, ou requêtes
  // jamais parties). Voir lib/db-retry.ts.
  return client.$extends({
    name: "neon-reprise-connexion",
    query: {
      $allOperations({ operation, args, query }) {
        return withDbRetry(() => query(args), operation, args, {
          onRetry: (attempt, code) => logger.warn({ operation, code, attempt }, "Base : nouvel essai après erreur de connexion"),
        });
      },
    },
  });
}

// Le client étendu a la même API que PrismaClient (modèles, $transaction, $queryRaw) ; on garde le type
// PrismaClient pour ne pas changer la signature des ~130 modules qui l'importent (types Tx inclus).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db: PrismaClient = globalForPrisma.prisma ?? (createClient() as unknown as PrismaClient);

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
