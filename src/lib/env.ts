import { z } from "zod";
import { resolveDatabaseUrls } from "./db-url";
import { onNetlify } from "./hosting";

/**
 * Variables d'environnement validées au démarrage.
 * Les intégrations facultatives sont "non configurées" quand leur clé est absente :
 * l'application démarre, mais la fonctionnalité est affichée comme désactivée.
 */
const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

// Base Europe (intégration Neon, préfixe DATABASE_EU) : prioritaire, et suffit
// même si DATABASE_URL a disparu après suppression de l'ancienne base.
// Preview : branche Neon dédiée (PREVIEW_DATABASE_URL), jamais la base de production (voir lib/db-url.ts).
const resolvedDb = resolveDatabaseUrls();
if (resolvedDb.owner) process.env.DATABASE_URL = resolvedDb.owner;

const schema = z.object({
  APP_ENV: z.enum(["development", "preview", "production", "test"]).default("development"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: optional,
  BETTER_AUTH_URL: optional,
  TOKEN_ENCRYPTION_KEY: optional,
  REDIS_URL: optional,
  STRIPE_SECRET_KEY: optional,
  STRIPE_WEBHOOK_SECRET: optional,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: optional,
  RESEND_API_KEY: optional,
  RESEND_WEBHOOK_SECRET: optional,
  EMAIL_FROM: optional,
  EMAIL_REPLY_TO: optional,
  // Hors production : seules ces adresses reçoivent des e-mails (motifs séparés par des virgules, « * » = joker).
  EMAIL_TEST_ALLOWLIST: optional,
  S3_ENDPOINT: optional,
  S3_REGION: optional,
  S3_ACCESS_KEY_ID: optional,
  S3_SECRET_ACCESS_KEY: optional,
  S3_BUCKET: optional,
  S3_PUBLIC_URL: optional,
  BIGBUY_API_KEY: optional,
  BIGBUY_API_URL: optional,
  CJ_API_EMAIL: optional,
  CJ_API_KEY: optional,
  // AliExpress Dropshipping API (Open Platform) : App Key (non secrète) et App Secret (secret, serveur uniquement).
  ALIEXPRESS_APP_KEY: optional,
  ALIEXPRESS_APP_SECRET: optional,
  TRACK17_API_KEY: optional,
  AFTERSHIP_API_KEY: optional,
  API_V1_TOKEN: optional,
  // Flux catalogue en lecture seule pour l'AI Marketing Manager (produits publiés uniquement, aucune donnée client).
  MARKETING_FEED_TOKEN: optional,
  SENTRY_DSN: optional,
  LOG_LEVEL: z.string().default("info"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;
export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(
        "Configuration invalide : " +
          parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", "),
      );
    }
    if (parsed.data.APP_ENV === "production" && !parsed.data.BETTER_AUTH_SECRET) {
      throw new Error("BETTER_AUTH_SECRET est obligatoire en production.");
    }
    cached = parsed.data;
  }
  return cached;
}

/** État de chaque intégration externe, affiché dans l'administration. */
export function integrationStatus() {
  const e = env();
  return {
    stripe: Boolean(e.STRIPE_SECRET_KEY && e.STRIPE_WEBHOOK_SECRET),
    resend: Boolean(e.RESEND_API_KEY && e.EMAIL_FROM),
    storage: Boolean(e.S3_ENDPOINT && e.S3_ACCESS_KEY_ID && e.S3_SECRET_ACCESS_KEY && e.S3_BUCKET),
    redis: Boolean(e.REDIS_URL),
    bigbuy: Boolean(e.BIGBUY_API_KEY),
    cjdropshipping: Boolean(e.CJ_API_KEY), // CJ n'exige plus l'e-mail depuis l'API v2.0
    aliexpress: Boolean(e.ALIEXPRESS_APP_KEY && e.ALIEXPRESS_APP_SECRET),
    track17: Boolean(e.TRACK17_API_KEY),
    aftership: Boolean(e.AFTERSHIP_API_KEY),
    apiV1: Boolean(e.API_V1_TOKEN),
    marketingFeed: Boolean(e.MARKETING_FEED_TOKEN && e.MARKETING_FEED_TOKEN.length >= 32),
    sentry: Boolean(e.SENTRY_DSN),
  } as const;
}
export type IntegrationKey = keyof ReturnType<typeof integrationStatus>;

export type IntegrationState = "ok" | "warn" | "off" | "optional";
export type IntegrationLine = { label: string; state: IntegrationState; text: string; detail: string };

/** Mode d'une clé Stripe d'après son préfixe (aucune valeur n'est exposée). */
export function stripeKeyMode(key: string | undefined): "live" | "test" | "unknown" | null {
  if (!key) return null;
  if (/^(sk|rk)_live_/.test(key)) return "live";
  if (/^(sk|rk)_test_/.test(key)) return "test";
  return "unknown";
}

/**
 * État lisible des 4 intégrations du panneau d'administration. Contrairement au simple « configuré /
 * non configuré », il distingue ce qui manque vraiment de ce qui est volontairement absent :
 * - Redis n'est pas nécessaire : les tâches de fond tournent sur Vercel Schedules (vercel.json) ;
 * - le stockage R2/S3 n'est utile que pour téléverser ses propres images (les images produits sont chez CJ).
 */
export function integrationReport(): IntegrationLine[] {
  const e = env();
  const st = integrationStatus();
  const mode = stripeKeyMode(e.STRIPE_SECRET_KEY);
  const stripe: IntegrationLine =
    !e.STRIPE_SECRET_KEY
      ? { label: "Stripe", state: "off", text: "non configuré", detail: "STRIPE_SECRET_KEY manquante : aucun paiement possible." }
      : !e.STRIPE_WEBHOOK_SECRET
        ? { label: "Stripe", state: "warn", text: "webhook manquant", detail: "STRIPE_WEBHOOK_SECRET manquant : les paiements ne seraient pas confirmés." }
        : mode === "live"
          ? { label: "Stripe", state: "ok", text: "mode réel", detail: "Clé secrète live et secret de webhook présents." }
          : mode === "test"
            ? { label: "Stripe", state: e.APP_ENV === "production" ? "warn" : "ok", text: "mode test", detail: "Clé de test : paiements fictifs, commandes marquées « test »." }
            : { label: "Stripe", state: "warn", text: "clé inattendue", detail: "La clé secrète ne commence ni par sk_live_ ni par sk_test_." };
  return [
    stripe,
    st.resend
      ? { label: "Resend", state: "ok", text: "configuré", detail: "Clé d'API et expéditeur présents." }
      : { label: "Resend", state: "off", text: "non configuré", detail: "RESEND_API_KEY ou EMAIL_FROM manquant : aucun e-mail envoyé." },
    st.storage
      ? { label: "Stockage R2", state: "ok", text: "configuré", detail: "Téléversement d'images activé." }
      : { label: "Stockage R2", state: "optional", text: "facultatif", detail: "Non requis : les images produits sont hébergées par le fournisseur. Utile seulement pour téléverser vos propres images." },
    st.redis
      ? { label: "Tâches de fond", state: "ok", text: "Redis + worker", detail: "Files d'attente BullMQ actives." }
      : onNetlify()
        ? process.env.SCHEDULED_JOBS_ENABLED === "1" && process.env.JOBS_SECRET
          ? { label: "Tâches de fond", state: "ok", text: "Netlify", detail: "Redis non requis : maintenance toutes les heures, synchro CJ deux fois par jour." }
          : { label: "Tâches de fond", state: "warn", text: "arrêtées", detail: "SCHEDULED_JOBS_ENABLED et JOBS_SECRET à définir dans Netlify pour activer les tâches planifiées." }
        : { label: "Tâches de fond", state: "ok", text: "Vercel Schedules", detail: "Redis non requis : synchro CJ toutes les heures et maintenance toutes les 15 min (e-mails, paiements, suivi, alertes)." },
  ];
}

export const siteUrl = () => env().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
