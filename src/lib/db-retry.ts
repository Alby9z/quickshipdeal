/**
 * Reprise automatique des erreurs de connexion Prisma liées à la mise en veille de Neon.
 *
 * Neon (offre gratuite) suspend le calcul après quelques minutes d'inactivité et ferme alors les
 * connexions. Une instance Vercel (Fluid Compute) restée chaude garde ces connexions mortes dans le
 * pool Prisma : la requête suivante échoue (« Server has closed the connection », P1017) ou attend
 * le réveil au-delà du délai du pool (P2024). Constaté en production : pages produit en erreur 500
 * et tâches planifiées en échec.
 *
 * Règles (aucune écriture rejouée à l'aveugle) :
 * - P2024 / P1001 / P1002 : aucune requête n'a atteint la base → on peut rejouer n'importe quelle opération ;
 * - P1017 (connexion fermée en cours de route) : rejoué uniquement pour les lectures.
 */

const NOT_SENT_CODES = new Set(["P2024", "P1001", "P1002"]);
const CLOSED_CODES = new Set(["P1017"]);
const READ_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);

export function prismaErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const e = err as { code?: unknown; errorCode?: unknown; message?: unknown };
  if (typeof e.code === "string") return e.code;
  if (typeof e.errorCode === "string") return e.errorCode;
  // PrismaClientInitializationError sans code : délai du pool dépassé au premier accès.
  if (typeof e.message === "string" && /Timed out fetching a new connection from the connection pool/.test(e.message)) return "P2024";
  if (typeof e.message === "string" && /Server has closed the connection/.test(e.message)) return "P1017";
  return undefined;
}

/** Une requête SQL brute est rejouable si elle ne fait que lire (SELECT / WITH … SELECT). */
function isReadOnlyRaw(operation: string, args: unknown): boolean {
  if (operation !== "$queryRaw" && operation !== "$queryRawUnsafe") return false;
  let sql = "";
  if (typeof args === "string") sql = args;
  else if (Array.isArray(args) && typeof args[0] === "string") sql = args[0];
  else if (args && typeof args === "object") {
    const a = args as { strings?: unknown; sql?: unknown };
    if (Array.isArray(a.strings)) sql = a.strings.join("?");
    else if (typeof a.sql === "string") sql = a.sql;
  }
  return /^\s*(select|with)\b/i.test(sql) && !/\b(insert|update|delete|merge|alter|drop|create|truncate|grant|revoke)\b/i.test(sql);
}

export function isRetryableDbError(err: unknown, operation: string, args?: unknown): boolean {
  const code = prismaErrorCode(err);
  if (!code) return false;
  if (NOT_SENT_CODES.has(code)) return true;
  if (CLOSED_CODES.has(code)) return READ_OPERATIONS.has(operation) || isReadOnlyRaw(operation, args);
  return false;
}

export const DB_RETRY_DELAYS_MS = [300, 1500];

export async function withDbRetry<T>(
  run: () => Promise<T>,
  operation: string,
  args?: unknown,
  opts: { delays?: number[]; onRetry?: (attempt: number, code: string | undefined) => void; sleep?: (ms: number) => Promise<void> } = {},
): Promise<T> {
  const delays = opts.delays ?? DB_RETRY_DELAYS_MS;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (err) {
      if (attempt >= delays.length || !isRetryableDbError(err, operation, args)) throw err;
      opts.onRetry?.(attempt + 1, prismaErrorCode(err));
      await sleep(delays[attempt]!);
    }
  }
}

/**
 * Paramètres de connexion : délai de connexion 15 s (réveil Neon) et délai d'attente du pool
 * supérieur (20 s). Avec un délai de pool (10 s par défaut) plus court que la connexion, Prisma
 * abandonne avant la fin du réveil (P2024). Les valeurs déjà présentes dans l'URL sont conservées.
 */
export function withConnectionParams(url: string | undefined) {
  if (!url || !/^postgres(ql)?:\/\//.test(url)) return url;
  let out = url;
  const add = (k: string, v: string) => {
    if (!new RegExp(`[?&]${k}=`).test(out)) out = `${out}${out.includes("?") ? "&" : "?"}${k}=${v}`;
  };
  add("connect_timeout", "15");
  add("pool_timeout", "20");
  return out;
}
