import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

/**
 * Route TEMPORAIRE (supprimée après usage) : crée en SQL, avec le rôle propriétaire, les rôles
 * qsd_app (exécution), qsd_audit_ro (lecture seule), qsd_preview (preview) et la base neondb_preview.
 * Preview uniquement, protégée par clé. Elle ne reçoit JAMAIS de mot de passe : seulement des
 * empreintes SCRAM-SHA-256 calculées hors ligne (le mot de passe en clair n'existe que dans Vercel).
 * Idempotente : rejouée, elle remet les mêmes droits. Aucune donnée n'est lue, modifiée ni supprimée.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const KEY_SHA256 = "76b9f29d4e14f04dd9a81d5d8e4a92eb8bf33f7b89e76f59ba272377415499ab";
const SCRAM = /^SCRAM-SHA-256\$\d{4,6}:[A-Za-z0-9+/=]{16,64}\$[A-Za-z0-9+/=]{40,64}:[A-Za-z0-9+/=]{40,64}$/;
const ROLES = ["qsd_app", "qsd_audit_ro", "qsd_preview"] as const;
const SECRET_TABLES = `public."account", public."session", public."verification", public."twoFactor", public."IntegrationToken", public."rateLimit"`;

function authorized(key: string | null) {
  if (!key) return false;
  const a = createHash("sha256").update(key).digest();
  const b = Buffer.from(KEY_SHA256, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const ensureRole = (role: string, verifier: string, attrs: string) => [
  // Rôle créé sans aucun attribut privilégié (NOSUPERUSER, NOREPLICATION, NOBYPASSRLS par défaut).
  `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') THEN CREATE ROLE ${role} LOGIN; END IF; END $$`,
  `ALTER ROLE ${role} WITH LOGIN NOCREATEDB NOCREATEROLE ${attrs} PASSWORD '${verifier}'`,
];

function productionStatements(v: Record<(typeof ROLES)[number], string>) {
  return [
    // Rôle d'exécution : lignes seulement.
    ...ensureRole("qsd_app", v.qsd_app, "NOINHERIT CONNECTION LIMIT 60"),
    `ALTER ROLE qsd_app SET statement_timeout = '120s'`,
    `ALTER ROLE qsd_app SET idle_in_transaction_session_timeout = '120s'`,
    `GRANT CONNECT ON DATABASE neondb TO qsd_app`,
    `GRANT USAGE ON SCHEMA public TO qsd_app`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO qsd_app`,
    `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO qsd_app`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO qsd_app`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO qsd_app`,
    `REVOKE ALL ON TABLE public."_prisma_migrations" FROM qsd_app`,
    // Rôle d'audit : lecture seule, sans les tables de secrets.
    ...ensureRole("qsd_audit_ro", v.qsd_audit_ro, "NOINHERIT CONNECTION LIMIT 3"),
    `ALTER ROLE qsd_audit_ro SET default_transaction_read_only = on`,
    `ALTER ROLE qsd_audit_ro SET statement_timeout = '60s'`,
    `ALTER ROLE qsd_audit_ro SET idle_in_transaction_session_timeout = '60s'`,
    `GRANT CONNECT ON DATABASE neondb TO qsd_audit_ro`,
    `GRANT USAGE ON SCHEMA public TO qsd_audit_ro`,
    `GRANT SELECT ON ALL TABLES IN SCHEMA public TO qsd_audit_ro`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON TABLES TO qsd_audit_ro`,
    `REVOKE SELECT ON TABLE ${SECRET_TABLES} FROM qsd_audit_ro`,
    // Rôle de preview : aucun droit sur la base de production, propriétaire de sa propre base.
    ...ensureRole("qsd_preview", v.qsd_preview, "INHERIT CONNECTION LIMIT 20"),
    `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM qsd_preview`,
    `REVOKE ALL ON SCHEMA public FROM qsd_preview`,
  ];
}

// GET : seul verbe disponible pour l'appeler depuis l'outil de déploiement. Les empreintes SCRAM de mots de
// passe aléatoires de 256 bits ne permettent pas de retrouver ces mots de passe.
export async function GET(req: Request) {
  if (process.env.VERCEL_ENV !== "preview") return new NextResponse("Not found", { status: 404 });
  const params = new URL(req.url).searchParams;
  if (!authorized(params.get("key"))) return new NextResponse("Not found", { status: 404 });
  const v: Record<string, string> = Object.fromEntries(ROLES.map((r) => [r, params.get(r) ?? ""]));
  for (const r of ROLES) if (!SCRAM.test(v[r] ?? "")) return NextResponse.json({ ok: false, error: `empreinte SCRAM invalide pour ${r}` }, { status: 400 });

  // Connexion propriétaire à la base de PRODUCTION (variables de l'intégration Neon), jamais affichée.
  const ownerUrl = process.env.DATABASE_EU_DATABASE_URL_UNPOOLED ?? process.env.DATABASE_EU_DATABASE_URL;
  if (!ownerUrl) return NextResponse.json({ ok: false, error: "connexion propriétaire absente" }, { status: 500 });
  const owner = new PrismaClient({ datasourceUrl: ownerUrl, log: ["error"] });
  const done: string[] = [];
  try {
    const who = await owner.$queryRawUnsafe<{ db: string; usr: string }[]>(`SELECT current_database() AS db, current_user AS usr`);
    if (who[0]?.db !== "neondb" || who[0]?.usr !== "neondb_owner") throw new Error(`connexion inattendue (${who[0]?.usr}@${who[0]?.db})`);
    for (const sql of productionStatements(v as Record<(typeof ROLES)[number], string>)) {
      await owner.$executeRawUnsafe(sql);
      done.push(sql.replace(/PASSWORD '[^']*'/, "PASSWORD '***'").slice(0, 110));
    }
    // Base de preview, propriété de qsd_preview. Le rôle propriétaire n'en devient membre (SET, sans
    // héritage) que le temps de la créer et d'en fermer l'accès, puis l'appartenance est retirée.
    await owner.$executeRawUnsafe(`GRANT qsd_preview TO neondb_owner WITH INHERIT FALSE, SET TRUE`);
    try {
      const exists = await owner.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM pg_database WHERE datname = 'neondb_preview'`);
      if (!exists[0]?.n) {
        await owner.$executeRawUnsafe(`CREATE DATABASE neondb_preview OWNER qsd_preview`); // hors transaction
        done.push("CREATE DATABASE neondb_preview OWNER qsd_preview");
      } else done.push("neondb_preview existe déjà");
      await owner.$transaction([
        owner.$executeRawUnsafe(`SET LOCAL ROLE qsd_preview`),
        owner.$executeRawUnsafe(`REVOKE ALL ON DATABASE neondb_preview FROM PUBLIC`),
        owner.$executeRawUnsafe(`GRANT CONNECT, TEMPORARY ON DATABASE neondb_preview TO qsd_preview`),
      ]);
      done.push("neondb_preview : accès fermé à PUBLIC, ouvert à qsd_preview seul");
    } finally {
      await owner.$executeRawUnsafe(`REVOKE qsd_preview FROM neondb_owner`);
    }
    return NextResponse.json({ ok: true, done });
  } catch (e) {
    return NextResponse.json({ ok: false, done, error: (e as Error).message.slice(-400) }, { status: 500 });
  } finally {
    await owner.$disconnect();
  }
}
