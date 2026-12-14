import { NextResponse } from "next/server";
import { Webhook } from "svix";
import type { EmailStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { webhookSecret } from "@/lib/preview-webhook-secrets";
import { logger } from "@/lib/logger";
import { suppressMarketing, type SuppressionReason } from "@/modules/emails/suppression";

export const dynamic = "force-dynamic";

type ResendEvent = {
  type?: string;
  data?: { email_id?: string; from?: string; to?: string[] | string; bounce?: { type?: string; subType?: string } };
};

const domainOf = (addr: string | undefined) => addr?.match(/@([^>\s]+)>?\s*$/)?.[1]?.toLowerCase() ?? null;

/**
 * Le compte Resend est partagé avec d'autres sites (DigiProgTech…) et Resend envoie à chaque webhook
 * les événements de TOUT le compte : on ne traite que les e-mails partis du domaine de QuickShipDeals.
 */
function isOwnEvent(evt: ResendEvent, emailFrom: string | undefined) {
  const own = domainOf(emailFrom);
  if (!own) return true; // expéditeur non configuré : comportement historique
  return domainOf(evt.data?.from) === own;
}

/**
 * Statut cible et statuts d'origine autorisés : un événement arrivé en retard ne fait jamais
 * « reculer » un e-mail (ex. « delivered » reçu après « bounced » est ignoré).
 */
const TRANSITIONS: Record<string, { to: EmailStatus; from: EmailStatus[] }> = {
  "email.delivered": { to: "DELIVERED", from: ["QUEUED", "SENT"] },
  "email.bounced": { to: "BOUNCED", from: ["QUEUED", "SENT", "DELIVERED"] },
  "email.failed": { to: "FAILED", from: ["QUEUED", "SENT"] },
};

/** Statistiques newsletter : premier horodatage de chaque événement, par destinataire de campagne. */
const NEWSLETTER_FIELDS = {
  "email.delivered": "deliveredAt",
  "email.opened": "openedAt",
  "email.clicked": "clickedAt",
  "email.bounced": "bouncedAt",
  "email.complained": "complainedAt",
} as const;

function recipients(to: string[] | string | undefined) {
  return (Array.isArray(to) ? to : to ? [to] : []).filter((x): x is string => typeof x === "string" && x.includes("@"));
}

/** Plainte, rebond définitif ou adresse mise en liste de suppression par Resend → plus aucun envoi marketing. */
function suppressionReason(evt: ResendEvent): SuppressionReason | null {
  if (evt.type === "email.complained") return "complaint";
  if (evt.type === "email.suppressed") return "suppressed";
  if (evt.type === "email.bounced" && (evt.data?.bounce?.type ?? "").toLowerCase() === "permanent") return "hard_bounce";
  return null;
}

/**
 * Webhook Resend (signé Svix).
 * Depuis svix 2.x, `Webhook.verify()` ne renvoie plus le contenu : il lève une erreur si la signature
 * est invalide, puis le corps brut (déjà authentifié) est lu avec JSON.parse.
 * Idempotent : chaque svix-id n'est traité qu'une fois (table ProcessedWebhookEvent, préfixe « resend: »).
 */
export async function POST(req: Request) {
  const secret = await webhookSecret("resend");
  if (!secret) return NextResponse.json({ error: "Non configuré" }, { status: 503 });
  const body = await req.text();
  const svixId = req.headers.get("svix-id") ?? "";
  try {
    new Webhook(secret).verify(body, {
      "svix-id": svixId,
      "svix-timestamp": req.headers.get("svix-timestamp") ?? "",
      "svix-signature": req.headers.get("svix-signature") ?? "",
    });
  } catch {
    return NextResponse.json({ error: "Signature invalide" }, { status: 400 });
  }

  let evt: ResendEvent;
  try {
    evt = JSON.parse(body) as ResendEvent;
  } catch {
    // Signé mais illisible : inutile que Resend réessaie.
    logger.warn({ svixId }, "Webhook Resend : corps JSON invalide");
    return NextResponse.json({ error: "Corps invalide" }, { status: 400 });
  }

  const type = typeof evt?.type === "string" ? evt.type : "unknown";
  if (!isOwnEvent(evt, env().EMAIL_FROM)) return NextResponse.json({ received: true, ignored: "autre domaine" });
  try {
    await db.$transaction(async (tx) => {
      await tx.processedWebhookEvent.create({ data: { id: `resend:${svixId}`, provider: "resend", type } });
      const id = evt.data?.email_id;
      const t = TRANSITIONS[type];
      if (id && t) await tx.emailLog.updateMany({ where: { resendId: id, status: { in: t.from } }, data: { status: t.to } });
      const nf = NEWSLETTER_FIELDS[type as keyof typeof NEWSLETTER_FIELDS];
      if (id && nf) await tx.newsletterDelivery.updateMany({ where: { resendId: id, [nf]: null }, data: { [nf]: new Date() } });
      // Dans la même transaction : si la désinscription échoue, l'événement n'est pas marqué traité et Resend réessaie.
      const reason = suppressionReason(evt);
      if (reason) for (const address of recipients(evt.data?.to)) await suppressMarketing(address, reason, tx);
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return NextResponse.json({ received: true, duplicate: true });
    throw e; // 500 → Resend réessaiera
  }
  return NextResponse.json({ received: true });
}
