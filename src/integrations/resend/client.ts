import { Resend } from "resend";
import { env } from "@/lib/env";

let client: Resend | null | undefined;
export function resendClient(): Resend | null {
  if (client !== undefined) return client;
  const key = env().RESEND_API_KEY;
  client = key ? new Resend(key) : null;
  return client;
}

/**
 * Hors production (Preview, développement), un e-mail ne part que vers une adresse de test autorisée
 * (EMAIL_TEST_ALLOWLIST) : une Preview ne peut jamais écrire à un vrai client. Sans liste : aucun envoi.
 */
export function recipientAllowed(to: string, allowlist: string | undefined, vercelEnv = process.env.VERCEL_ENV, appEnv = env().APP_ENV) {
  if (vercelEnv === "production" || (appEnv === "production" && !vercelEnv)) return true;
  const address = to.trim().toLowerCase();
  return (allowlist ?? "")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
    .some((pattern) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^@,\\s]*")}$`).test(address));
}

export async function deliverViaResend(msg: { to: string; subject: string; html: string; text?: string; idempotencyKey: string; headers?: Record<string, string> }) {
  const c = resendClient();
  const from = env().EMAIL_FROM;
  if (!c || !from) return { status: "not_configured" as const };
  if (!recipientAllowed(msg.to, env().EMAIL_TEST_ALLOWLIST)) return { status: "blocked" as const, error: "Préproduction : destinataire hors liste de test (EMAIL_TEST_ALLOWLIST)" };
  const { data, error } = await c.emails.send(
    { from, to: msg.to, subject: msg.subject, html: msg.html, ...(msg.text ? { text: msg.text } : {}), replyTo: env().EMAIL_REPLY_TO, ...(msg.headers ? { headers: msg.headers } : {}) },
    { idempotencyKey: msg.idempotencyKey.slice(0, 256) },
  );
  if (error) return { status: "error" as const, error: `${error.name}: ${error.message}` };
  return { status: "sent" as const, id: data?.id };
}
