import { NextResponse } from "next/server";
import { Webhook } from "svix";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

type ResendEvent = { type?: string; data?: { email_id?: string } };

/**
 * Statuts de délivrabilité Resend (signés Svix). Met à jour l'historique des e-mails.
 * Depuis svix 2.x, `Webhook.verify()` ne renvoie plus le contenu : il lève une erreur si la signature
 * est invalide, puis le corps brut (déjà authentifié) est lu avec JSON.parse.
 */
export async function POST(req: Request) {
  const secret = env().RESEND_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Non configuré" }, { status: 503 });
  const body = await req.text();
  try {
    new Webhook(secret).verify(body, {
      "svix-id": req.headers.get("svix-id") ?? "",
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
    logger.warn({ svixId: req.headers.get("svix-id") }, "Webhook Resend : corps JSON invalide");
    return NextResponse.json({ error: "Corps invalide" }, { status: 400 });
  }

  const id = evt?.data?.email_id;
  const status = evt?.type === "email.delivered" ? "DELIVERED" : evt?.type === "email.bounced" ? "BOUNCED" : evt?.type === "email.failed" ? "FAILED" : null;
  if (id && status) await db.emailLog.updateMany({ where: { resendId: id }, data: { status } });
  return NextResponse.json({ received: true });
}
