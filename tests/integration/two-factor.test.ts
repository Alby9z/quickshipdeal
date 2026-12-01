/**
 * Double authentification (2FA) de bout en bout, via l'API Better Auth réelle (base de test) :
 * activation, connexion en deux étapes, codes de secours, verrouillage, comptes sans 2FA inchangés,
 * réinitialisation par le support et 2FA obligatoire pour l'équipe.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createOTP } from "@better-auth/utils/otp";
import { base32 } from "@better-auth/utils/base32";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { resetDb } from "./helpers";

// next/headers n'existe pas hors requête : getCurrentUser lit ces en-têtes simulés.
const hdrs = { current: new Headers() };
vi.mock("next/headers", () => ({ headers: async () => hdrs.current, cookies: async () => ({ get: () => undefined, set: () => undefined }) }));

const PASSWORD = "MotDePasse-Test-2026";
const ORIGIN = "http://localhost:3000";

function cookieHeader(res: Response, previous = "") {
  const jar = new Map<string, string>();
  for (const part of previous.split("; ").filter(Boolean)) {
    const [k = "", ...v] = part.split("=");
    jar.set(k, v.join("="));
  }
  for (const c of res.headers.getSetCookie()) {
    const [pair = "", ...attrs] = c.split(";");
    const [k = "", ...v] = pair.split("=");
    const expired = attrs.some((a) => /max-age=0\b/i.test(a.trim()));
    if (expired || v.join("=") === "") jar.delete(k.trim());
    else jar.set(k.trim(), v.join("="));
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}

const req = (cookie = "") => new Headers({ cookie, origin: ORIGIN, "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250)}` });

async function createVerifiedUser(email: string) {
  await auth.api.signUpEmail({ body: { name: "Client 2FA", email, password: PASSWORD }, headers: req() });
  await db.user.update({ where: { email }, data: { emailVerified: true } });
  return db.user.findUniqueOrThrow({ where: { email } });
}

async function signIn(email: string, password = PASSWORD) {
  const res = await auth.api.signInEmail({ body: { email, password }, headers: req(), asResponse: true });
  return { res, body: (await res.clone().json()) as Record<string, unknown>, cookie: cookieHeader(res) };
}

async function codeFromUri(uri: string) {
  const secret = new URL(uri).searchParams.get("secret")!;
  return createOTP(base32.decode(secret), { digits: 6, period: 30 }).totp();
}

async function enable2fa(email: string) {
  const { cookie } = await signIn(email);
  const enabled = await auth.api.enableTwoFactor({ body: { password: PASSWORD }, headers: req(cookie) });
  if (!("totpURI" in enabled)) throw new Error("TOTP attendu");
  const code = await codeFromUri(enabled.totpURI);
  await auth.api.verifyTOTP({ body: { code }, headers: req(cookie) });
  return { uri: enabled.totpURI, backupCodes: enabled.backupCodes };
}

describe("2FA clients", () => {
  beforeEach(async () => {
    await resetDb();
    await db.role.create({ data: { key: "CUSTOMER", name: "Client" } });
  });

  it("un compte sans 2FA se connecte avec le seul mot de passe (clients existants non bloqués)", async () => {
    await createVerifiedUser("sans2fa@example.test");
    const { body, cookie } = await signIn("sans2fa@example.test");
    expect(body.twoFactorRedirect).toBeUndefined();
    expect(cookie).toContain("session_token");
  });

  it("activation : QR/URI otpauth, 10 codes de secours, code à 6 chiffres obligatoire pour confirmer", async () => {
    await createVerifiedUser("active@example.test");
    const { cookie } = await signIn("active@example.test");
    const enabled = await auth.api.enableTwoFactor({ body: { password: PASSWORD }, headers: req(cookie) });
    if (!("totpURI" in enabled)) throw new Error("TOTP attendu");
    expect(enabled.totpURI).toMatch(/^otpauth:\/\/totp\/QuickShipDeals:/);
    expect(enabled.totpURI).toContain("digits=6");
    expect(enabled.backupCodes).toHaveLength(10);
    // Tant que le code n'est pas vérifié, la 2FA n'est pas active (pas de verrouillage accidentel).
    expect((await db.user.findUniqueOrThrow({ where: { email: "active@example.test" } })).twoFactorEnabled).toBe(false);
    await expect(auth.api.verifyTOTP({ body: { code: "000000" }, headers: req(cookie) })).rejects.toThrow();
    await auth.api.verifyTOTP({ body: { code: await codeFromUri(enabled.totpURI) }, headers: req(cookie) });
    expect((await db.user.findUniqueOrThrow({ where: { email: "active@example.test" } })).twoFactorEnabled).toBe(true);
    // Le secret est stocké chiffré, jamais en clair.
    const row = await db.twoFactor.findFirstOrThrow({ where: { user: { email: "active@example.test" } } });
    expect(enabled.totpURI).not.toContain(row.secret);
    // Alerte de sécurité journalisée.
    expect(await db.auditLog.count({ where: { action: "security.2fa_enabled" } })).toBe(1);
    expect(await db.emailLog.count({ where: { type: "security_alert", to: "active@example.test" } })).toBe(1);
  });

  it("connexion en deux étapes : le mot de passe seul ne crée aucune session", async () => {
    await createVerifiedUser("deux@example.test");
    const { uri } = await enable2fa("deux@example.test");
    await db.session.deleteMany();

    const step1 = await signIn("deux@example.test");
    expect(step1.body.twoFactorRedirect).toBe(true);
    expect(step1.body.twoFactorMethods).toEqual(["totp"]);
    expect(await db.session.count()).toBe(0);
    expect(step1.cookie).not.toContain("session_token");

    await expect(auth.api.verifyTOTP({ body: { code: "123456" }, headers: req(step1.cookie) })).rejects.toThrow();
    expect(await db.session.count()).toBe(0);

    const ok = await auth.api.verifyTOTP({ body: { code: await codeFromUri(uri) }, headers: req(step1.cookie), asResponse: true });
    expect(ok.status).toBe(200);
    expect(cookieHeader(ok)).toContain("session_token");
    expect(await db.session.count()).toBe(1);
  });

  it("code de secours : fonctionne une seule fois", async () => {
    await createVerifiedUser("secours@example.test");
    const { backupCodes } = await enable2fa("secours@example.test");
    const a = await signIn("secours@example.test");
    const ok = await auth.api.verifyBackupCode({ body: { code: backupCodes[0]! }, headers: req(a.cookie), asResponse: true });
    expect(ok.status).toBe(200);
    const b = await signIn("secours@example.test");
    await expect(auth.api.verifyBackupCode({ body: { code: backupCodes[0]! }, headers: req(b.cookie) })).rejects.toThrow();
  });

  it("sans le cookie de la 1re étape, un code valide ne donne pas accès", async () => {
    await createVerifiedUser("vol@example.test");
    const { uri } = await enable2fa("vol@example.test");
    await expect(auth.api.verifyTOTP({ body: { code: await codeFromUri(uri) }, headers: req("") })).rejects.toThrow();
  });

  it("désactivation : exige le mot de passe, puis connexion par mot de passe seul", async () => {
    await createVerifiedUser("off@example.test");
    const { uri } = await enable2fa("off@example.test");
    const s = await signIn("off@example.test");
    const v = await auth.api.verifyTOTP({ body: { code: await codeFromUri(uri) }, headers: req(s.cookie), asResponse: true });
    const cookie = cookieHeader(v, s.cookie);
    await expect(auth.api.disableTwoFactor({ body: { password: "mauvais-mot-de-passe" }, headers: req(cookie) })).rejects.toThrow();
    await auth.api.disableTwoFactor({ body: { password: PASSWORD }, headers: req(cookie) });
    expect((await db.user.findUniqueOrThrow({ where: { email: "off@example.test" } })).twoFactorEnabled).toBe(false);
    expect((await signIn("off@example.test")).body.twoFactorRedirect).toBeUndefined();
    expect(await db.auditLog.count({ where: { action: "security.2fa_disabled" } })).toBe(1);
  });

  it("réinitialisation par le support : supprime le secret, révoque les sessions, prévient le client", async () => {
    const u = await createVerifiedUser("perdu@example.test");
    await enable2fa("perdu@example.test");
    const staff = await db.user.create({ data: { email: "support@example.test", name: "Support", emailVerified: true } });
    const { resetTwoFactorByAdmin } = await import("@/modules/auth/security-events");
    await resetTwoFactorByAdmin(u.id, staff.id);
    expect(await db.twoFactor.count({ where: { userId: u.id } })).toBe(0);
    expect(await db.session.count({ where: { userId: u.id } })).toBe(0);
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).twoFactorEnabled).toBe(false);
    expect(await db.auditLog.count({ where: { action: "security.2fa_reset_by_admin", actorId: staff.id } })).toBe(1);
  });
});

describe("2FA obligatoire pour l'équipe", () => {
  beforeEach(async () => {
    await resetDb();
    await db.role.create({ data: { key: "CUSTOMER", name: "Client" } });
    const perm = await db.permission.create({ data: { key: "dashboard:read", description: "Tableau de bord" } });
    await db.role.create({ data: { key: "ADMIN", name: "Admin", permissions: { create: { permissionId: perm.id } } } });
  });

  async function adminSession(email: string) {
    const u = await createVerifiedUser(email);
    const role = await db.role.findUniqueOrThrow({ where: { key: "ADMIN" } });
    await db.userRole.create({ data: { userId: u.id, roleId: role.id } });
    return u;
  }

  it("sans réglage : un admin sans 2FA garde ses permissions (aucun blocage par défaut)", async () => {
    await adminSession("admin1@example.test");
    hdrs.current = req((await signIn("admin1@example.test")).cookie);
    const { getCurrentUser } = await import("@/modules/auth/session");
    const me = await getCurrentUser();
    expect(me?.permissions.has("dashboard:read")).toBe(true);
    expect(me?.needsTwoFactorSetup).toBe(false);
  });

  it("réglage actif : admin sans 2FA = aucune permission ; admin avec 2FA = permissions intactes", async () => {
    await db.appSetting.create({ data: { key: "security", value: { adminRequire2fa: true } } });
    await adminSession("admin2@example.test");
    hdrs.current = req((await signIn("admin2@example.test")).cookie);
    const { getCurrentUser, assertPermission } = await import("@/modules/auth/session");
    const me = await getCurrentUser();
    expect(me?.needsTwoFactorSetup).toBe(true);
    expect(me?.permissions.size).toBe(0);
    await expect(assertPermission("dashboard:read")).rejects.toThrow();

    const { uri } = await enable2fa("admin2@example.test");
    const s = await signIn("admin2@example.test");
    const v = await auth.api.verifyTOTP({ body: { code: await codeFromUri(uri) }, headers: req(s.cookie), asResponse: true });
    hdrs.current = req(cookieHeader(v, s.cookie));
    const me2 = await getCurrentUser();
    expect(me2?.needsTwoFactorSetup).toBe(false);
    expect(me2?.permissions.has("dashboard:read")).toBe(true);
  });
});
