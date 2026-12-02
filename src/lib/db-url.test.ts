import { describe, expect, it } from "vitest";
import { resolveDatabaseUrls } from "./db-url";

const prod = "postgresql://neondb_owner:x@ep-prod-pooler.example/neondb";
describe("choix de la base", () => {
  it("production : rôle propriétaire pour les migrations, rôle limité à l'exécution", () => {
    expect(resolveDatabaseUrls({ VERCEL_ENV: "production", DATABASE_EU_DATABASE_URL: prod, DATABASE_APP_URL: "postgresql://qsd_app:y@h/neondb" })).toMatchObject({
      owner: prod,
      runtime: "postgresql://qsd_app:y@h/neondb",
      isolatedPreview: false,
    });
  });
  it("preview isolée : sa base, jamais les variables de production", () => {
    const r = resolveDatabaseUrls({ VERCEL_ENV: "preview", DATABASE_EU_DATABASE_URL: prod, DATABASE_APP_URL: "postgresql://qsd_app:y@h/neondb", PREVIEW_DATABASE_URL: "postgresql://qsd_preview:z@h/neondb_preview" });
    expect(r).toEqual({ runtime: "postgresql://qsd_preview:z@h/neondb_preview", owner: "postgresql://qsd_preview:z@h/neondb_preview", direct: "postgresql://qsd_preview:z@h/neondb_preview", isolatedPreview: true });
  });
  it("refuse une preview « isolée » qui vise la base de production", () => {
    expect(() => resolveDatabaseUrls({ VERCEL_ENV: "preview", PREVIEW_DATABASE_URL: "postgresql://u:p@h/neondb" })).toThrow();
  });
  it("PREVIEW_DATABASE_URL est ignorée en production", () => {
    expect(resolveDatabaseUrls({ VERCEL_ENV: "production", DATABASE_EU_DATABASE_URL: prod, PREVIEW_DATABASE_URL: "postgresql://u:p@h/neondb_preview" }).owner).toBe(prod);
  });
});
