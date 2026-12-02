import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { db, withConnectTimeout } from "@/lib/db";
import { auditDatabaseUrl, databaseName, PRODUCTION_DATABASE_NAME, resolveDatabaseUrls } from "@/lib/db-url";

// Lecture de la base de PRODUCTION avec le rôle qsd_audit_ro (lecture seule) quand il est configuré ;
// sinon avec la connexion de l'application (cas historique : preview branchée sur la production).
const auditUrl = auditDatabaseUrl();
const auditDb = auditUrl ? new PrismaClient({ datasourceUrl: withConnectTimeout(auditUrl), log: ["error"] }) : db;

/**
 * Audit de la base en LECTURE SEULE (schéma, migrations, rôles, privilèges, volumes, cohérence).
 * - Uniquement sur les déploiements Preview (protégés par l'authentification Vercel) ;
 * - clé dont seule l'empreinte SHA-256 figure ici ;
 * - toutes les requêtes tournent dans une transaction `READ ONLY` : PostgreSQL refuse toute écriture ;
 * - aucune donnée personnelle renvoyée (ni e-mail, ni nom, ni adresse) : uniquement des métadonnées et des comptages.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const KEY_SHA256 = "76b9f29d4e14f04dd9a81d5d8e4a92eb8bf33f7b89e76f59ba272377415499ab";

function authorized(key: string | null) {
  if (!key) return false;
  const a = createHash("sha256").update(key).digest();
  const b = Buffer.from(KEY_SHA256, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

type Row = Record<string, unknown>;
const plain = (rows: Row[]) =>
  rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "bigint" ? Number(v) : v])));

/** Requêtes de métadonnées : aucune ne lit de donnée personnelle. */
const SECTIONS: Record<string, string> = {
  whoami: `SELECT current_user AS "currentUser", session_user AS "sessionUser", current_database() AS db, version() AS version,
             current_setting('transaction_read_only') AS "readOnly", current_setting('server_version_num') AS "serverVersionNum"`,
  /** Connexions ouvertes par rôle (sans le texte des requêtes) : montre quel rôle utilise la production. */
  sessions: `SELECT usename AS role, datname AS db, count(*)::int AS n, max(backend_start) AS "lastConnect"
             FROM pg_stat_activity WHERE usename IS NOT NULL AND usename NOT IN ('cloud_admin') GROUP BY 1, 2 ORDER BY 1, 2`,
  migrations: `SELECT migration_name AS name, started_at AS "startedAt", finished_at AS "finishedAt", rolled_back_at AS "rolledBackAt",
                 applied_steps_count AS steps, (logs IS NOT NULL) AS "hasLogs", left(checksum, 12) AS checksum
               FROM "_prisma_migrations" ORDER BY started_at`,
  columns: `SELECT table_name AS t, column_name AS c, data_type AS type, udt_name AS udt, is_nullable AS nullable, column_default AS def
            FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name, ordinal_position`,
  constraints: `SELECT conrelid::regclass::text AS t, conname AS name, contype AS type, pg_get_constraintdef(oid) AS def
                FROM pg_constraint WHERE connamespace = 'public'::regnamespace ORDER BY 1, 2`,
  indexes: `SELECT tablename AS t, indexname AS name, indexdef AS def FROM pg_indexes WHERE schemaname = 'public' ORDER BY 1, 2`,
  enums: `SELECT t.typname AS name, array_agg(e.enumlabel ORDER BY e.enumsortorder)::text AS labels
          FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE n.nspname = 'public' GROUP BY t.typname ORDER BY 1`,
  schemas: `SELECT nspname AS name, pg_get_userbyid(nspowner) AS owner, nspacl::text AS acl FROM pg_namespace
            WHERE nspname NOT LIKE 'pg_%' AND nspname <> 'information_schema' ORDER BY 1`,
  extensions: `SELECT extname AS name, extversion AS version FROM pg_extension ORDER BY 1`,
  roles: `SELECT rolname AS name, rolsuper AS super, rolinherit AS inherit, rolcreaterole AS "createRole", rolcreatedb AS "createDb",
            rolcanlogin AS login, rolreplication AS replication, rolbypassrls AS "bypassRls", rolconnlimit AS "connLimit",
            (rolvaliduntil IS NOT NULL) AS "hasExpiry"
          FROM pg_roles WHERE rolname NOT LIKE 'pg\\_%' ORDER BY 1`,
  memberships: `SELECT r.rolname AS role, m.rolname AS member, g.rolname AS grantor, am.admin_option AS "adminOption",
                  am.inherit_option AS "inheritOption", am.set_option AS "setOption"
                FROM pg_auth_members am JOIN pg_roles r ON r.oid = am.roleid JOIN pg_roles m ON m.oid = am.member
                LEFT JOIN pg_roles g ON g.oid = am.grantor ORDER BY 1, 2`,
  databaseAcl: `SELECT datname AS name, pg_get_userbyid(datdba) AS owner, datacl::text AS acl FROM pg_database WHERE NOT datistemplate ORDER BY 1`,
  tableOwners: `SELECT c.relkind AS kind, pg_get_userbyid(c.relowner) AS owner, count(*)::int AS n
                FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','S','v','m') GROUP BY 1, 2 ORDER BY 1, 2`,
  /** Privilèges explicites par rôle bénéficiaire, agrégés (tables, séquences, vues du schéma public). */
  grants: `SELECT CASE c.relkind WHEN 'S' THEN 'sequence' ELSE 'table' END AS kind,
             CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee,
             a.privilege_type AS privilege, count(*)::int AS objects, bool_or(a.is_grantable) AS grantable
           FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
           WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','S','v','m')
           GROUP BY 1, 2, 3 ORDER BY 2, 1, 3`,
  tablesWithoutAcl: `SELECT count(*)::int AS n FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relacl IS NULL`,
  defaultAcl: `SELECT pg_get_userbyid(d.defaclrole) AS "forRole", n.nspname AS schema, d.defaclobjtype AS "objType", d.defaclacl::text AS acl
               FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace ORDER BY 1, 2, 3`,
  /** Ce que chaque rôle connu peut RÉELLEMENT faire (héritage compris) sur le schéma public. */
  effective: `WITH r AS (SELECT rolname FROM pg_roles WHERE rolname NOT LIKE 'pg\\_%'),
                   t AS MATERIALIZED (SELECT oid FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'),
                   s AS MATERIALIZED (SELECT oid FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'S')
              SELECT r.rolname AS role,
                (SELECT count(*) FROM t WHERE has_table_privilege(r.rolname, t.oid, 'SELECT'))::int AS "tablesSelect",
                (SELECT count(*) FROM t WHERE has_table_privilege(r.rolname, t.oid, 'INSERT'))::int AS "tablesInsert",
                (SELECT count(*) FROM t WHERE has_table_privilege(r.rolname, t.oid, 'UPDATE'))::int AS "tablesUpdate",
                (SELECT count(*) FROM t WHERE has_table_privilege(r.rolname, t.oid, 'DELETE'))::int AS "tablesDelete",
                (SELECT count(*) FROM t WHERE has_table_privilege(r.rolname, t.oid, 'TRUNCATE'))::int AS "tablesTruncate",
                (SELECT count(*) FROM t WHERE has_table_privilege(r.rolname, t.oid, 'REFERENCES,TRIGGER'))::int AS "tablesRefTrigger",
                (SELECT count(*) FROM s WHERE has_sequence_privilege(r.rolname, s.oid, 'USAGE,UPDATE'))::int AS "seqWrite",
                (SELECT count(*) FROM t)::int AS "tablesTotal",
                has_schema_privilege(r.rolname, 'public', 'USAGE') AS "schemaUsage",
                has_schema_privilege(r.rolname, 'public', 'CREATE') AS "schemaCreate",
                has_database_privilege(r.rolname, current_database(), 'CONNECT') AS "dbConnect",
                has_database_privilege(r.rolname, current_database(), 'CREATE') AS "dbCreate",
                has_database_privilege(r.rolname, current_database(), 'TEMP') AS "dbTemp",
                (SELECT count(*) FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','S')
                   AND pg_has_role(r.rolname, c.relowner, 'USAGE'))::int AS "ownsViaMembership"
              FROM r ORDER BY 1`,
  rls: `SELECT relname AS t, relrowsecurity AS rls, relforcerowsecurity AS forced FROM pg_class
        WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND (relrowsecurity OR relforcerowsecurity)`,
  policies: `SELECT tablename AS t, policyname AS name, roles::text AS roles, cmd FROM pg_policies WHERE schemaname = 'public'`,
  functions: `SELECT p.proname AS name, pg_get_userbyid(p.proowner) AS owner, p.prosecdef AS "securityDefiner"
              FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace ORDER BY 1`,
  rowCounts: `SELECT relname AS t, n_live_tup::int AS "estimatedRows" FROM pg_stat_user_tables WHERE schemaname = 'public' ORDER BY relname`,
};

/** Empreintes du schéma réel, table par table, pour comparaison avec une base construite à partir des migrations. */
const FINGERPRINT: Record<string, string> = {
  tables: `SELECT c.relname AS t,
      md5(coalesce((SELECT string_agg(column_name || ':' || udt_name || ':' || is_nullable || ':' || coalesce(column_default, ''), '|' ORDER BY column_name)
                    FROM information_schema.columns WHERE table_schema = 'public' AND table_name = c.relname), '')) AS cols,
      md5(coalesce((SELECT string_agg(conname || ':' || pg_get_constraintdef(oid), '|' ORDER BY conname) FROM pg_constraint WHERE conrelid = c.oid AND contype <> 'n'), '')) AS cons,
      md5(coalesce((SELECT string_agg(indexname || ':' || indexdef, '|' ORDER BY indexname) FROM pg_indexes WHERE schemaname = 'public' AND tablename = c.relname), '')) AS idx
    FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' ORDER BY 1`,
  enums: `SELECT t.typname AS name, md5(string_agg(e.enumlabel, '|' ORDER BY e.enumsortorder)) AS labels
          FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid WHERE t.typnamespace = 'public'::regnamespace GROUP BY 1 ORDER BY 1`,
};

/** Contrôles métier (comptages uniquement). */
const CHECKS: Record<string, string> = {
  counts: `SELECT
      (SELECT count(*) FROM "Product")::int AS products,
      (SELECT count(*) FROM "Product" WHERE status = 'PUBLISHED')::int AS "productsPublished",
      (SELECT count(*) FROM "Product" WHERE "deletedAt" IS NOT NULL)::int AS "productsDeleted",
      (SELECT count(*) FROM "ProductVariant")::int AS variants,
      (SELECT count(*) FROM "Category")::int AS categories,
      (SELECT count(*) FROM "Inventory")::int AS inventories,
      (SELECT count(*) FROM "Supplier")::int AS suppliers,
      (SELECT count(*) FROM "SupplierProduct")::int AS "supplierProducts",
      (SELECT count(*) FROM "SupplierCategoryMap")::int AS "supplierCategoryMaps",
      (SELECT count(*) FROM "SupplierSync")::int AS "supplierSyncs",
      (SELECT count(*) FROM "PriceHistory")::int AS "priceHistory",
      (SELECT count(*) FROM "Order")::int AS orders,
      (SELECT count(*) FROM "Payment")::int AS payments,
      (SELECT count(*) FROM "Refund")::int AS refunds,
      (SELECT count(*) FROM "user")::int AS users,
      (SELECT count(*) FROM "session" WHERE "expiresAt" > now())::int AS "activeSessions",
      (SELECT count(*) FROM "twoFactor")::int AS "twoFactorRows",
      (SELECT count(*) FROM "verification")::int AS verifications,
      (SELECT count(*) FROM "verification" WHERE "expiresAt" < now())::int AS "verificationsExpired",
      (SELECT count(*) FROM "BlogPost")::int AS "blogPosts",
      (SELECT count(*) FROM "SeoMetadata")::int AS "seoMetadata",
      (SELECT count(*) FROM "Carrier")::int AS carriers,
      (SELECT count(*) FROM "ShippingRate")::int AS "shippingRates",
      (SELECT count(*) FROM "ProcessedWebhookEvent")::int AS "processedWebhooks",
      (SELECT count(*) FROM "AuditLog")::int AS "auditLogs",
      (SELECT count(*) FROM "rateLimit")::int AS "rateLimitRows"`,
  orders: `SELECT status::text, "paymentStatus"::text AS "paymentStatus",
             CASE WHEN "stripeCheckoutSessionId" LIKE 'cs\\_test\\_%' THEN 'test' WHEN "stripeCheckoutSessionId" LIKE 'cs\\_live\\_%' THEN 'live'
                  WHEN "stripeCheckoutSessionId" IS NULL THEN 'none' ELSE 'other' END AS "stripeMode",
             count(*)::int AS n, sum("totalCents")::int AS "totalCents", sum("refundedCents")::int AS "refundedCents",
             count(*) FILTER (WHERE "costTotalCents" = 0)::int AS "zeroCost", min("createdAt") AS first, max("createdAt") AS last
           FROM "Order" GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`,
  ordersIsTest: `SELECT column_name FROM information_schema.columns WHERE table_name = 'Order' AND column_name = 'isTest'`,
  payments: `SELECT status::text, provider, count(*)::int AS n, count(*) FILTER (WHERE "disputeId" IS NOT NULL)::int AS disputes FROM "Payment" GROUP BY 1, 2`,
  refunds: `SELECT status::text, count(*)::int AS n, sum("amountCents")::int AS cents FROM "Refund" GROUP BY 1`,
  orderIntegrity: `SELECT
      (SELECT count(*) FROM "Order" o WHERE NOT EXISTS (SELECT 1 FROM "OrderItem" i WHERE i."orderId" = o.id))::int AS "ordersWithoutItems",
      (SELECT count(*) FROM "Order" o WHERE o."paymentStatus" = 'SUCCEEDED' AND NOT EXISTS (SELECT 1 FROM "Payment" p WHERE p."orderId" = o.id))::int AS "paidWithoutPayment",
      (SELECT count(*) FROM "Order" o WHERE o."paidAt" IS NOT NULL AND o."paymentStatus" <> 'SUCCEEDED' AND o."paymentStatus" <> 'REFUNDED' AND o."paymentStatus" <> 'PARTIALLY_REFUNDED')::int AS "paidAtButNotPaid",
      (SELECT count(*) FROM "Order" o WHERE o."refundedCents" > o."totalCents")::int AS "overRefunded",
      (SELECT count(*) FROM "Order" o WHERE o."totalCents" <> o."subtotalCents" - o."discountCents" + o."shippingCents")::int AS "totalMismatch"`,
  users: `SELECT r.name AS role, count(DISTINCT ur."userId")::int AS users,
            count(DISTINCT ur."userId") FILTER (WHERE u."twoFactorEnabled")::int AS "with2fa",
            count(DISTINCT ur."userId") FILTER (WHERE NOT u."emailVerified")::int AS unverified,
            count(DISTINCT ur."userId") FILTER (WHERE u."isBlocked")::int AS blocked
          FROM "UserRole" ur JOIN "Role" r ON r.id = ur."roleId" JOIN "user" u ON u.id = ur."userId" GROUP BY 1 ORDER BY 1`,
  usersGlobal: `SELECT count(*)::int AS users, count(*) FILTER (WHERE "twoFactorEnabled")::int AS "with2fa",
                  count(*) FILTER (WHERE NOT "emailVerified")::int AS unverified, count(*) FILTER (WHERE "deletedAt" IS NOT NULL)::int AS deleted,
                  count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM "UserRole" ur WHERE ur."userId" = u.id))::int AS "withoutRole"
                FROM "user" u`,
  twoFactorOrphans: `SELECT count(*)::int AS n FROM "twoFactor" t LEFT JOIN "user" u ON u.id = t."userId" WHERE u."twoFactorEnabled" IS NOT TRUE`,
  accounts: `SELECT "providerId" AS provider, count(*)::int AS n, count(*) FILTER (WHERE password IS NOT NULL)::int AS "withPassword" FROM "account" GROUP BY 1`,
  catalog: `SELECT
      (SELECT count(*) FROM "Product" p WHERE p.status = 'PUBLISHED' AND p."primaryCategoryId" IS NULL)::int AS "activeWithoutCategory",
      (SELECT count(*) FROM "Product" p WHERE p.status = 'PUBLISHED' AND NOT EXISTS (SELECT 1 FROM "ProductImage" i WHERE i."productId" = p.id))::int AS "activeWithoutImage",
      (SELECT count(*) FROM "Product" p WHERE p.status = 'PUBLISHED' AND p."priceCents" <= 0)::int AS "activeZeroPrice",
      (SELECT count(*) FROM "Product" p WHERE p.status = 'PUBLISHED' AND p."costPriceCents" <= 0)::int AS "activeZeroCost",
      (SELECT count(*) FROM "Product" p WHERE p.status = 'PUBLISHED' AND p."supplierId" IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM "SupplierProduct" sp WHERE sp."productId" = p.id))::int AS "activeSupplierWithoutLink",
      (SELECT count(*) FROM "Product" p WHERE p.status = 'PUBLISHED' AND p.availability = 'OUT_OF_STOCK')::int AS "activeOutOfStock",
      (SELECT count(*) FROM "Product" p WHERE p."trackInventory" AND NOT EXISTS (SELECT 1 FROM "Inventory" i WHERE i."productId" = p.id)
         AND NOT EXISTS (SELECT 1 FROM "ProductVariant" v JOIN "Inventory" i ON i."variantId" = v.id WHERE v."productId" = p.id))::int AS "trackedWithoutInventory",
      (SELECT count(*) FROM "Inventory" WHERE "productId" IS NULL AND "variantId" IS NULL)::int AS "inventoryOrphans",
      (SELECT count(*) FROM "Inventory" WHERE "productId" IS NOT NULL AND "variantId" IS NOT NULL)::int AS "inventoryBoth",
      (SELECT count(*) FROM "Inventory" WHERE quantity < 0 OR reserved < 0 OR reserved > quantity)::int AS "inventoryInvalid",
      (SELECT count(*) FROM "ProductVariant" v WHERE v."priceCents" IS NOT NULL AND v."priceCents" <= 0)::int AS "variantZeroPrice",
      (SELECT count(*) FROM "SupplierProduct" WHERE "productId" IS NULL)::int AS "supplierProductsUnlinked",
      (SELECT count(*) FROM "SupplierProduct" sp WHERE sp."variantId" IS NOT NULL AND sp."productId" IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v.id = sp."variantId" AND v."productId" = sp."productId"))::int AS "supplierVariantMismatch",
      (SELECT count(*) FROM (SELECT "supplierId", "externalId" FROM "SupplierProduct" WHERE "externalId" IS NOT NULL GROUP BY 1, 2 HAVING count(*) > 1) d)::int AS "duplicateExternalId",
      (SELECT count(*) FROM (SELECT lower(name) FROM "Product" WHERE status = 'PUBLISHED' GROUP BY 1 HAVING count(*) > 1) d)::int AS "duplicateActiveNames",
      (SELECT count(*) FROM (SELECT "supplierId", "supplierReference" FROM "Product" WHERE "supplierReference" IS NOT NULL AND "deletedAt" IS NULL GROUP BY 1, 2 HAVING count(*) > 1) d)::int AS "duplicateSupplierReference",
      (SELECT count(*) FROM "Category" c WHERE c."parentId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Category" p WHERE p.id = c."parentId"))::int AS "categoryOrphans",
      (SELECT count(*) FROM "SupplierCategoryMap" WHERE "categoryId" IS NULL)::int AS "categoryMapsUnmapped",
      (SELECT count(*) FROM "SupplierProduct" WHERE "lastSyncedAt" < now() - interval '48 hours')::int AS "supplierProductsStale48h",
      (SELECT max("lastSyncedAt") FROM "SupplierProduct") AS "lastSupplierProductSync"`,
  freight: `SELECT count(*) FILTER (WHERE "freightCents" IS NULL)::int AS "linkedWithoutFreight", count(*)::int AS linked
            FROM "SupplierProduct" WHERE "productId" IS NOT NULL`,
  availability: `SELECT availability::text, count(*)::int AS n FROM "SupplierProduct" GROUP BY 1`,
  syncs: `SELECT kind, status::text, count(*)::int AS n, max("createdAt") AS last, sum("errorsCount")::int AS errors, sum("priceChanges")::int AS "priceChanges"
          FROM "SupplierSync" GROUP BY 1, 2 ORDER BY 1, 2`,
  syncsRecent: `SELECT kind, status::text, "startedAt", "finishedAt", "itemsTotal", "itemsUpdated", "priceChanges", "errorsCount", left("errorMessage", 200) AS error
                FROM "SupplierSync" ORDER BY "createdAt" DESC LIMIT 15`,
  syncsLast48h: `SELECT date_trunc('hour', "createdAt") AS h, kind, status::text, count(*)::int AS n FROM "SupplierSync"
                 WHERE "createdAt" > now() - interval '48 hours' GROUP BY 1, 2, 3 ORDER BY 1 DESC LIMIT 60`,
  priceHistory: `SELECT source, field, count(*)::int AS n, max("createdAt") AS last FROM "PriceHistory" GROUP BY 1, 2 ORDER BY 1, 2`,
  priceHistoryOrphans: `SELECT count(*)::int AS n FROM "PriceHistory" ph WHERE ph."variantId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v.id = ph."variantId")`,
  settings: `SELECT key, CASE WHEN key ILIKE '%secret%' OR key ILIKE '%token%' OR key ILIKE '%key%' THEN '[masqué]' ELSE left(value::text, 400) END AS value, "updatedAt"
             FROM "AppSetting" WHERE key NOT IN ('business') AND key NOT ILIKE '%secret%' AND key NOT ILIKE '%token%' ORDER BY 1`,
  integrationTokens: `SELECT provider, "accessTokenExpiresAt" < now() AS "accessExpired", "refreshTokenExpiresAt" < now() AS "refreshExpired",
                        ("refreshToken" IS NOT NULL) AS "hasRefresh", ("accessToken" LIKE 'enc:v1:%') AS "accessEncrypted",
                        ("refreshToken" IS NULL OR "refreshToken" LIKE 'enc:v1:%') AS "refreshEncrypted", "updatedAt" FROM "IntegrationToken"`,
  settingKeys: `SELECT key, "updatedAt" FROM "AppSetting" ORDER BY 1`,
  webhooks: `SELECT provider, count(*)::int AS n, max("processedAt") AS last FROM "ProcessedWebhookEvent" GROUP BY 1`,
  auditActions: `SELECT action, count(*)::int AS n, max("createdAt") AS last FROM "AuditLog" WHERE "createdAt" > now() - interval '7 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 60`,
};

async function runAll(queries: Record<string, string>) {
  const out: Record<string, unknown> = {};
  await auditDb.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
      for (const [name, sql] of Object.entries(queries)) {
        await tx.$executeRawUnsafe(`SAVEPOINT s`);
        try {
          out[name] = plain(await tx.$queryRawUnsafe<Row[]>(sql));
          await tx.$executeRawUnsafe(`RELEASE SAVEPOINT s`);
        } catch (e) {
          await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT s`);
          out[name] = { error: (e as Error).message.slice(-300) };
        }
      }
      // Preuve : la transaction refuse l'écriture.
      await tx.$executeRawUnsafe(`SAVEPOINT w`);
      try {
        await tx.$executeRawUnsafe(`CREATE TEMP TABLE audit_write_probe (x int)`);
        out.writeProbe = "ÉCHEC : écriture acceptée";
      } catch (e) {
        out.writeProbe = `refusée (${(e as Error).message.split("\n").pop()?.slice(0, 120)})`;
      }
      await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT w`);
    },
    { timeout: 100_000, maxWait: 20_000 },
  );
  return out;
}

/** Hôte et rôle de la connexion utilisée (jamais le mot de passe ni l'URL complète) : vérifie la séparation Preview / Production. */
function describeConnection() {
  const describe = (raw: string | undefined) => {
    if (!raw) return null;
    try {
      const u = new URL(raw);
      return { host: u.hostname, user: decodeURIComponent(u.username), database: u.pathname.replace(/^\//, "") };
    } catch {
      return "url-invalide";
    }
  };
  return {
    runtime: describe(resolveDatabaseUrls().runtime),
    rolesManaged: process.env.DB_ROLES_MANAGED === "1",
    audit: auditUrl ? describe(auditUrl) : "connexion de l'application",
    vercelEnv: process.env.VERCEL_ENV ?? null,
    gitRef: process.env.VERCEL_GIT_COMMIT_REF ?? null,
  };
}

/**
 * Preuve d'isolation : écrit un marqueur dans la base de la PREVIEW, puis vérifie avec le rôle
 * d'audit (lecture seule, base de production) que la production ne le voit pas et refuse l'écriture.
 * Ne s'exécute que si la preview tourne sur une base qui n'est PAS celle de production.
 */
async function isolationProbe() {
  const runtimeDb = databaseName(process.env.DATABASE_URL);
  if (!auditUrl) return { ok: false, reason: "rôle d'audit non configuré (DB_ROLES_MANAGED) : production non joignable en lecture seule" };
  if (!runtimeDb || runtimeDb === PRODUCTION_DATABASE_NAME) return { ok: false, reason: `la preview tourne sur la base « ${runtimeDb} » : test d'écriture refusé` };
  const key = `isolation-probe-${Date.now()}`;
  await db.appSetting.create({ data: { key, value: { probe: true } } });
  const seenInPreview = (await db.appSetting.count({ where: { key } })) === 1;
  const prod = await auditDb.$queryRawUnsafe<{ n: number; db: string; usr: string }[]>(
    `SELECT (SELECT count(*)::int FROM "AppSetting" WHERE key = $1) AS n, current_database() AS db, current_user AS usr`,
    key,
  );
  let prodWrite: string;
  try {
    await auditDb.$executeRawUnsafe(`INSERT INTO "AppSetting" (key, value, "updatedAt") VALUES ($1, '{}'::jsonb, now())`, key);
    prodWrite = "ÉCHEC : écriture acceptée en production";
  } catch (e) {
    prodWrite = `refusée (${(e as Error).message.split("\n").pop()?.slice(0, 120)})`;
  }
  // Le rôle de la preview n'a aucun droit sur les tables de production.
  const previewRole = (await db.$queryRawUnsafe<{ usr: string }[]>(`SELECT current_user AS usr`))[0]?.usr ?? "";
  const rights = await auditDb.$queryRawUnsafe<{ tables: number; readable: number; writable: number }[]>(
    `SELECT count(*)::int AS tables,
            count(*) FILTER (WHERE has_table_privilege($1, c.oid, 'SELECT'))::int AS readable,
            count(*) FILTER (WHERE has_table_privilege($1, c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE'))::int AS writable
     FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'`,
    previewRole,
  );
  await db.appSetting.delete({ where: { key } });
  const p = prod[0];
  return {
    ok: seenInPreview && p?.n === 0 && prodWrite.startsWith("refusée") && rights[0]?.readable === 0 && rights[0]?.writable === 0,
    preview: { database: runtimeDb, role: previewRole, markerWritten: seenInPreview, markerRemoved: true },
    production: { database: p?.db, auditRole: p?.usr, markerVisible: p?.n, writeAttempt: prodWrite, previewRoleRights: rights[0] },
  };
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV !== "preview") return new NextResponse("Not found", { status: 404 });
  const params = new URL(req.url).searchParams;
  if (!authorized(params.get("key"))) return new NextResponse("Not found", { status: 404 });
  const part = params.get("part") ?? "schema";
  if (part === "isolation") {
    try {
      return NextResponse.json({ part, generatedAt: new Date().toISOString(), connection: describeConnection(), ...(await isolationProbe()) });
    } catch (e) {
      return NextResponse.json({ ok: false, error: (e as Error).message.slice(-400) }, { status: 500 });
    }
  }
  const only = params.get("only")?.split(",");
  const base = part === "checks" ? CHECKS : part === "fingerprint" ? FINGERPRINT : SECTIONS;
  const queries = only ? Object.fromEntries(Object.entries(base).filter(([k]) => only.includes(k))) : base;
  try {
    const result = await runAll(queries);
    return NextResponse.json({ ok: true, part, generatedAt: new Date().toISOString(), connection: describeConnection(), result });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message.slice(-400) }, { status: 500 });
  }
}
