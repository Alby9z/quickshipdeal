import { PrismaClient } from "@prisma/client";

// Base Europe connectée avec le préfixe DATABASE_EU (intégration Neon) : prioritaire.
const euUrl = process.env.DATABASE_EU_DATABASE_URL ?? process.env.DATABASE_EU_URL;
if (euUrl) process.env.DATABASE_URL = euUrl;

// Neon met la base en veille quand le site est calme : le réveil peut dépasser les 5 s
// d'attente par défaut de Prisma. On laisse 15 s, sauf si l'URL fixe déjà sa propre valeur.
const url = process.env.DATABASE_URL;
if (url && /^postgres(ql)?:\/\//.test(url) && !/[?&]connect_timeout=/.test(url)) {
  process.env.DATABASE_URL = `${url}${url.includes("?") ? "&" : "?"}connect_timeout=15`;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env.APP_ENV === "development" ? ["warn", "error"] : ["error"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
