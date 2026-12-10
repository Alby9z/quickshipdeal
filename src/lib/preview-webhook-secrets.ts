import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { decryptSecret, encryptSecret } from "@/lib/secret-box";

/**
 * Secrets de signature des webhooks de TEST, propres aux déploiements Preview.
 *
 * En production, les secrets viennent uniquement des variables d'environnement (STRIPE_WEBHOOK_SECRET,
 * RESEND_WEBHOOK_SECRET). Sur une Preview, la recette crée ses propres points de terminaison de test
 * (Stripe en mode test, Resend) et en garde le secret chiffré (AES-256-GCM) dans la base de Preview,
 * qui est isolée de la production : le secret ne passe jamais par une variable, un journal ou une réponse.
 */
export type PreviewWebhookProvider = "stripe" | "resend";
const KEY = (p: PreviewWebhookProvider) => `preview.webhook.${p}`;

export function isPreviewDeployment() {
  return process.env.VERCEL_ENV === "preview" && env().APP_ENV !== "production";
}

type Stored = { endpointId: string; url: string; secret: string; createdAt: string };

export async function storePreviewWebhook(provider: PreviewWebhookProvider, v: { endpointId: string; url: string; secret: string }) {
  if (!isPreviewDeployment()) throw new Error("Réservé aux déploiements Preview.");
  const value: Stored = { endpointId: v.endpointId, url: v.url, secret: encryptSecret(v.secret), createdAt: new Date().toISOString() };
  await db.appSetting.upsert({ where: { key: KEY(provider) }, create: { key: KEY(provider), value }, update: { value } });
}

/** Point de terminaison de test enregistré (sans le secret). */
export async function previewWebhookInfo(provider: PreviewWebhookProvider) {
  if (!isPreviewDeployment()) return null;
  const row = await db.appSetting.findUnique({ where: { key: KEY(provider) } });
  const v = row?.value as Stored | undefined;
  return v ? { endpointId: v.endpointId, url: v.url, createdAt: v.createdAt } : null;
}

/** Secret de signature : variable d'environnement d'abord ; sur Preview seulement, repli sur le secret de test stocké. */
export async function webhookSecret(provider: PreviewWebhookProvider): Promise<string | undefined> {
  const fromEnv = provider === "stripe" ? env().STRIPE_WEBHOOK_SECRET : env().RESEND_WEBHOOK_SECRET;
  if (fromEnv) return fromEnv;
  if (!isPreviewDeployment()) return undefined;
  const row = await db.appSetting.findUnique({ where: { key: KEY(provider) } });
  const v = row?.value as Stored | undefined;
  if (!v?.secret) return undefined;
  try {
    return decryptSecret(v.secret);
  } catch {
    return undefined;
  }
}
