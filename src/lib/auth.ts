import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { createAuthMiddleware } from "better-auth/api";
import { db } from "./db";
import { env, siteUrl } from "./env";
import { clientIpHeaders, onNetlify } from "./hosting";

/**
 * Authentification Better Auth :
 * - e-mail + mot de passe, vérification d'adresse obligatoire ;
 * - réinitialisation du mot de passe par e-mail ;
 * - sessions en base, cookies HttpOnly / Secure (en HTTPS) / SameSite=Lax ;
 * - limitation de débit sur les routes sensibles (anti brute force).
 * Les rôles sont gérés dans nos tables Role/UserRole (voir modules/auth/session.ts).
 */
export const auth = betterAuth({
  appName: "QuickShipDeals",
  baseURL: env().BETTER_AUTH_URL ?? siteUrl(),
  secret: env().BETTER_AUTH_SECRET ?? "dev-only-insecure-secret-change-me-32chars",
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    autoSignIn: false,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 3600,
    sendResetPassword: async ({ user, url }) => {
      const { sendEmail } = await import("@/modules/emails/service");
      await sendEmail({
        type: "reset_password",
        to: user.email,
        data: { name: user.name, url },
        idempotencyKey: `reset_password:${user.id}:${Date.now()}`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 24 * 3600,
    sendVerificationEmail: async ({ user, url }) => {
      const { sendEmail } = await import("@/modules/emails/service");
      await sendEmail({
        type: "verify_email",
        to: user.email,
        data: { name: user.name, url },
        idempotencyKey: `verify_email:${user.id}:${Date.now()}`,
      });
    },
    afterEmailVerification: async (user) => {
      const { sendEmail } = await import("@/modules/emails/service");
      await sendEmail({ type: "welcome", to: user.email, data: { name: user.name }, idempotencyKey: `welcome:${user.id}` });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/request-password-reset": { window: 300, max: 3 },
      "/send-verification-email": { window: 300, max: 3 },
      // 2FA : 5 essais/minute par IP (le plugin verrouille aussi le compte après échecs répétés).
      "/two-factor/verify-totp": { window: 60, max: 5 },
      "/two-factor/verify-backup-code": { window: 60, max: 5 },
      "/two-factor/enable": { window: 60, max: 5 },
      "/two-factor/disable": { window: 60, max: 5 },
      "/two-factor/generate-backup-codes": { window: 300, max: 3 },
    },
  },
  advanced: {
    useSecureCookies: siteUrl().startsWith("https://"),
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    ...(onNetlify() ? { ipAddress: { ipAddressHeaders: clientIpHeaders() } } : {}),
  },
  // Domaine principal + URLs générées par l'hébergeur (Vercel : alias de projet, branche, déploiement ; Netlify : URL du site).
  trustedOrigins: [
    siteUrl(),
    ...[process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL]
      .filter((h): h is string => Boolean(h))
      .map((h) => `https://${h}`),
    ...(onNetlify() && process.env.URL?.startsWith("https://") ? [process.env.URL] : []),
  ],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          const role = await db.role.findUnique({ where: { key: "CUSTOMER" } });
          await db.$transaction([
            db.customerProfile.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} }),
            ...(role
              ? [db.userRole.upsert({ where: { userId_roleId: { userId: user.id, roleId: role.id } }, create: { userId: user.id, roleId: role.id }, update: {} })]
              : []),
          ]);
        },
      },
    },
  },
  hooks: {
    // Alerte de sécurité par e-mail quand la 2FA est activée ou désactivée sur un compte.
    after: createAuthMiddleware(async (ctx) => {
      const path = ctx.path ?? "";
      if (path !== "/two-factor/disable" && path !== "/two-factor/verify-totp") return;
      const session = ctx.context.session;
      if (!session) return; // vérification lors d'une connexion : pas un changement de réglage
      const returned = ctx.context.returned as { status?: boolean; token?: string } | Response | undefined;
      if (!returned || returned instanceof Response || returned instanceof Error) return;
      const enabledBefore = Boolean((session.user as { twoFactorEnabled?: boolean | null }).twoFactorEnabled);
      const event = path === "/two-factor/disable" ? "2fa_disabled" : !enabledBefore ? "2fa_enabled" : null;
      if (!event) return;
      const { recordSecurityEvent } = await import("@/modules/auth/security-events");
      await recordSecurityEvent(session.user.id, event).catch(() => undefined);
    }),
  },
  plugins: [
    twoFactor({
      issuer: "QuickShipDeals",
      // Code à 6 chiffres, période de 30 s (standard Google Authenticator / Authy / 1Password…).
      totpOptions: { digits: 6, period: 30 },
      backupCodeOptions: { amount: 10, length: 10, storeBackupCodes: "encrypted" },
      // Fenêtre de 10 min pour saisir le code après le mot de passe ; appareil de confiance 30 jours.
      twoFactorCookieMaxAge: 600,
      trustDeviceMaxAge: 30 * 24 * 3600,
      accountLockout: { enabled: true, maxFailedAttempts: 10, durationSeconds: 15 * 60 },
    }),
    nextCookies(),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
