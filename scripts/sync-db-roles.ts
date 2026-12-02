// Synchronise, avec le rôle PROPRIÉTAIRE et au build uniquement (DB_ROLES_MANAGED=1), les rôles gérés et
// la base de preview. Idempotent ; ne lit, ne modifie ni ne supprime aucune donnée. Les mots de passe sont
// dérivés en mémoire (src/lib/db-roles.ts) et ne sont jamais affichés : les erreurs sont nettoyées.
import { PrismaClient } from "@prisma/client";
import { derivedPassword, MANAGED_ROLES, PREVIEW_DATABASE_NAME, rolesManaged } from "../src/lib/db-roles";
import { ownerUrls } from "../src/lib/db-url";

const SECRET_TABLES = `public."account", public."session", public."verification", public."twoFactor", public."IntegrationToken", public."rateLimit"`;

const role = (name: string, attrs: string) => [
  `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${name}') THEN CREATE ROLE ${name} LOGIN; END IF; END $$`,
  `ALTER ROLE ${name} WITH LOGIN NOCREATEDB NOCREATEROLE ${attrs} PASSWORD '${derivedPassword(name as (typeof MANAGED_ROLES)[number])}'`,
];

function statements() {
  return [
    ...role("qsd_app", "NOINHERIT"),
    `ALTER ROLE qsd_app SET statement_timeout = '120s'`,
    `ALTER ROLE qsd_app SET idle_in_transaction_session_timeout = '120s'`,
    `GRANT CONNECT ON DATABASE neondb TO qsd_app`,
    `GRANT USAGE ON SCHEMA public TO qsd_app`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO qsd_app`,
    `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO qsd_app`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO qsd_app`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO qsd_app`,
    `REVOKE ALL ON TABLE public."_prisma_migrations" FROM qsd_app`,

    ...role("qsd_audit_ro", "NOINHERIT"),
    `ALTER ROLE qsd_audit_ro SET default_transaction_read_only = on`,
    `ALTER ROLE qsd_audit_ro SET statement_timeout = '60s'`,
    `ALTER ROLE qsd_audit_ro SET idle_in_transaction_session_timeout = '60s'`,
    `GRANT CONNECT ON DATABASE neondb TO qsd_audit_ro`,
    `GRANT USAGE ON SCHEMA public TO qsd_audit_ro`,
    `GRANT SELECT ON ALL TABLES IN SCHEMA public TO qsd_audit_ro`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON TABLES TO qsd_audit_ro`,
    `REVOKE SELECT ON TABLE ${SECRET_TABLES} FROM qsd_audit_ro`,

    ...role("qsd_preview", "INHERIT"),
    `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM qsd_preview`,
    `REVOKE ALL ON SCHEMA public FROM qsd_preview`,
  ];
}

function clean(e: unknown) {
  let m = (e as Error).message ?? String(e);
  for (const r of MANAGED_ROLES) m = m.split(derivedPassword(r)).join("***");
  return m.replace(/PASSWORD '[^']*'/g, "PASSWORD '***'").split("\n").filter(Boolean).slice(-2).join(" ");
}

async function main() {
  if (!rolesManaged()) return console.log("Rôles gérés : désactivé (DB_ROLES_MANAGED != 1).");
  const { direct } = ownerUrls();
  if (!direct) throw new Error("Connexion propriétaire absente.");
  const owner = new PrismaClient({ datasourceUrl: direct, log: [] });
  try {
    const who = (await owner.$queryRawUnsafe<{ db: string; usr: string }[]>(`SELECT current_database() AS db, current_user AS usr`))[0];
    if (who?.db !== "neondb" || who?.usr !== "neondb_owner") throw new Error(`Connexion inattendue (${who?.usr}@${who?.db}) : synchronisation annulée.`);
    for (const sql of statements()) await owner.$executeRawUnsafe(sql);

    // Base de preview, propriété de qsd_preview : le rôle propriétaire n'en est membre (SET, sans héritage)
    // que le temps de la créer et d'en fermer l'accès à PUBLIC, puis l'appartenance est retirée.
    await owner.$executeRawUnsafe(`GRANT qsd_preview TO neondb_owner WITH INHERIT FALSE, SET TRUE`);
    try {
      const exists = (await owner.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM pg_database WHERE datname = '${PREVIEW_DATABASE_NAME}'`))[0]?.n;
      if (!exists) await owner.$executeRawUnsafe(`CREATE DATABASE ${PREVIEW_DATABASE_NAME} OWNER qsd_preview`);
      await owner.$transaction([
        owner.$executeRawUnsafe(`SET LOCAL ROLE qsd_preview`),
        owner.$executeRawUnsafe(`REVOKE ALL ON DATABASE ${PREVIEW_DATABASE_NAME} FROM PUBLIC`),
        owner.$executeRawUnsafe(`GRANT CONNECT, TEMPORARY ON DATABASE ${PREVIEW_DATABASE_NAME} TO qsd_preview`),
      ]);
    } finally {
      await owner.$executeRawUnsafe(`REVOKE qsd_preview FROM neondb_owner`);
    }
    console.log(`Rôles gérés synchronisés : ${MANAGED_ROLES.join(", ")} ; base ${PREVIEW_DATABASE_NAME} prête.`);
  } finally {
    await owner.$disconnect();
  }
}

main().catch((e) => {
  console.error(`Synchronisation des rôles en échec : ${clean(e)}`);
  process.exit(1);
});
