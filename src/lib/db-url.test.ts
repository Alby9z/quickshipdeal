import { describe, expect, it } from "vitest";
import { auditDatabaseUrl, databaseName, neonEndpoint, resolveDatabaseUrls } from "./db-url";
import { derivedPassword } from "./db-roles";

const base = {
  BETTER_AUTH_SECRET: "un-secret-de-test-suffisamment-long",
  DATABASE_EU_DATABASE_URL: "postgresql://neondb_owner:x@ep-prod-pooler.example/neondb?sslmode=require",
  DATABASE_EU_DATABASE_URL_UNPOOLED: "postgresql://neondb_owner:x@ep-prod.example/neondb?sslmode=require",
};

describe("choix de la base", () => {
  it("sans rôles gérés : comportement historique (rôle propriétaire)", () => {
    const r = resolveDatabaseUrls({ ...base, VERCEL_ENV: "production" });
    expect(r.runtime).toBe(base.DATABASE_EU_DATABASE_URL);
    expect(auditDatabaseUrl({ ...base, VERCEL_ENV: "preview" })).toBeUndefined();
  });

  it("production : migrations en propriétaire, exécution en qsd_app (mot de passe dérivé)", () => {
    const env = { ...base, VERCEL_ENV: "production", DB_ROLES_MANAGED: "1", DATABASE_APP_ROLE: "qsd_app" };
    const r = resolveDatabaseUrls(env);
    expect(r.owner).toBe(base.DATABASE_EU_DATABASE_URL);
    const u = new URL(r.runtime!);
    expect([u.username, u.password, u.hostname, databaseName(r.runtime)]).toEqual(["qsd_app", derivedPassword("qsd_app", env), "ep-prod-pooler.example", "neondb"]);
    expect(u.searchParams.get("sslmode")).toBe("require");
  });

  const branch = {
    PREVIEW_DATABASE_URL: "postgresql://qsd_pv_app:y@ep-preview-pooler.example/qsd_preview?sslmode=require",
    PREVIEW_DATABASE_URL_UNPOOLED: "postgresql://qsd_pv_migrator:z@ep-preview.example/qsd_preview?sslmode=require",
  };

  it("preview : branche Neon dédiée, exécution en rôle limité, migrations en qsd_pv_migrator", () => {
    const env = { ...base, ...branch, VERCEL_ENV: "preview", DB_ROLES_MANAGED: "1", PREVIEW_DB_ISOLATED: "1", DATABASE_APP_ROLE: "qsd_app" };
    const r = resolveDatabaseUrls(env);
    expect(r.isolatedPreview).toBe(true);
    expect(r.runtime).toBe(branch.PREVIEW_DATABASE_URL);
    expect(r.owner).toBe(branch.PREVIEW_DATABASE_URL_UNPOOLED);
    expect(r.direct).toBe(branch.PREVIEW_DATABASE_URL_UNPOOLED);
    for (const url of [r.runtime, r.owner, r.direct]) expect(neonEndpoint(url)).toBe("ep-preview");
  });

  it("preview sans branche configurée : refus (jamais de repli sur la production)", () => {
    expect(() => resolveDatabaseUrls({ ...base, VERCEL_ENV: "preview" })).toThrow();
    expect(() => resolveDatabaseUrls({ ...base, VERCEL_ENV: "preview", PREVIEW_DATABASE_URL: branch.PREVIEW_DATABASE_URL })).toThrow();
  });

  it("preview pointant vers l'endpoint ou la base de production : refus", () => {
    const onProd = { PREVIEW_DATABASE_URL: "postgresql://a:b@ep-prod-pooler.example/qsd_preview", PREVIEW_DATABASE_URL_UNPOOLED: "postgresql://a:b@ep-prod.example/qsd_preview" };
    expect(() => resolveDatabaseUrls({ ...base, ...onProd, VERCEL_ENV: "preview" })).toThrow(/production/);
    const neondb = { ...branch, PREVIEW_DATABASE_URL: "postgresql://a:b@ep-preview-pooler.example/neondb" };
    expect(() => resolveDatabaseUrls({ ...base, ...neondb, VERCEL_ENV: "preview" })).toThrow(/neondb/);
  });

  it("preview sans variables de production (DATABASE_EU_* retirées de Preview) : fonctionne", () => {
    // Le build exporte DATABASE_URL / DIRECT_URL = URL de la preview ; elles ne doivent pas être prises pour la production.
    const env = { ...branch, VERCEL_ENV: "preview", DATABASE_URL: branch.PREVIEW_DATABASE_URL_UNPOOLED, DIRECT_URL: branch.PREVIEW_DATABASE_URL_UNPOOLED };
    const r = resolveDatabaseUrls(env);
    expect(r.runtime).toBe(branch.PREVIEW_DATABASE_URL);
    expect(r.direct).toBe(branch.PREVIEW_DATABASE_URL_UNPOOLED);
  });

  it("le diagnostic ne se connecte jamais à la production depuis une preview", () => {
    expect(auditDatabaseUrl({ ...base, ...branch, VERCEL_ENV: "preview", DB_ROLES_MANAGED: "1", AUDIT_DATABASE_URL: base.DATABASE_EU_DATABASE_URL })).toBeUndefined();
    const url = auditDatabaseUrl({ ...base, VERCEL_ENV: "production", DB_ROLES_MANAGED: "1" })!;
    expect([new URL(url).username, databaseName(url)]).toEqual(["qsd_audit_ro", "neondb"]);
  });

  it("la production ignore les variables PREVIEW_*", () => {
    const r = resolveDatabaseUrls({ ...base, ...branch, VERCEL_ENV: "production" });
    expect(r.runtime).toBe(base.DATABASE_EU_DATABASE_URL);
    expect(r.direct).toBe(base.DATABASE_EU_DATABASE_URL_UNPOOLED);
  });

  it("chaque rôle a son propre mot de passe, qui dépend du secret", () => {
    const a = derivedPassword("qsd_app", base);
    expect(a).not.toBe(derivedPassword("qsd_preview", base));
    expect(a).not.toBe(derivedPassword("qsd_app", { BETTER_AUTH_SECRET: "un-autre-secret-de-test-assez-long" }));
    expect(derivedPassword("qsd_app", { ...base, DB_ROLES_SECRET: "secret-dedie-aux-roles-de-base" })).not.toBe(a);
  });

});
