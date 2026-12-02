import { describe, expect, it } from "vitest";
import { auditDatabaseUrl, databaseName, resolveDatabaseUrls } from "./db-url";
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

  it("preview isolée : base neondb_preview et rôle qsd_preview, pour tout", () => {
    const env = { ...base, VERCEL_ENV: "preview", DB_ROLES_MANAGED: "1", PREVIEW_DB_ISOLATED: "1", DATABASE_APP_ROLE: "qsd_app" };
    const r = resolveDatabaseUrls(env);
    expect(r.isolatedPreview).toBe(true);
    for (const url of [r.runtime, r.owner, r.direct]) {
      expect(databaseName(url)).toBe("neondb_preview");
      expect(new URL(url!).username).toBe("qsd_preview");
    }
  });

  it("le diagnostic lit la production avec qsd_audit_ro", () => {
    const url = auditDatabaseUrl({ ...base, VERCEL_ENV: "preview", DB_ROLES_MANAGED: "1", PREVIEW_DB_ISOLATED: "1" })!;
    expect([new URL(url).username, databaseName(url)]).toEqual(["qsd_audit_ro", "neondb"]);
  });

  it("chaque rôle a son propre mot de passe, qui dépend du secret", () => {
    const a = derivedPassword("qsd_app", base);
    expect(a).not.toBe(derivedPassword("qsd_preview", base));
    expect(a).not.toBe(derivedPassword("qsd_app", { BETTER_AUTH_SECRET: "un-autre-secret-de-test-assez-long" }));
    expect(derivedPassword("qsd_app", { ...base, DB_ROLES_SECRET: "secret-dedie-aux-roles-de-base" })).not.toBe(a);
  });

  it("preview isolée sans rôles gérés : refus", () => {
    expect(() => resolveDatabaseUrls({ ...base, VERCEL_ENV: "preview", PREVIEW_DB_ISOLATED: "1" })).toThrow();
  });
});
