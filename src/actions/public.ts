"use server";

import { headers } from "next/headers";
import { CONTACT_CATEGORY_VALUES } from "@/modules/support/categories";
import { z } from "zod";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { toActionError, type ActionResult } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { SOURCES, TOPICS, confirmSubscription, subscribe, unsubscribe, updatePreferences, type Preferences, type Source, type Topic } from "@/modules/newsletter/subscribers";
import { sendEmail } from "@/modules/emails/service";
import { nextTicketNumber } from "@/modules/orders/numbering";
import { getCurrentUser } from "@/modules/auth/session";

/**
 * Inscription newsletter en double opt-in : rien n'est envoyé d'autre que l'e-mail de confirmation,
 * et le message affiché est le même que l'adresse soit connue ou non (pas de divulgation d'inscription).
 */
export async function subscribeNewsletterAction(_: unknown, form: FormData): Promise<ActionResult> {
  try {
    const ip = clientIp(await headers());
    if (!(await rateLimit(`nl:${ip}`, 5, 600)).ok) return { ok: false, error: "Trop de tentatives." };
    if (form.get("website")) return { ok: true, message: NL_SENT }; // pot de miel anti-robot
    const email = z.string().trim().toLowerCase().email().max(200).parse(form.get("email"));
    if (form.get("consent") !== "on") return { ok: false, error: "Merci de cocher la case de consentement." };
    const source = (SOURCES as readonly string[]).includes(String(form.get("source"))) ? (String(form.get("source")) as Source) : "footer";
    const r = await subscribe(email, source, ip);
    if (r.token) await sendEmail({ type: "newsletter_confirm", to: email, data: { url: `${siteUrl()}/newsletter/confirmation?t=${r.token}` }, idempotencyKey: `newsletter_confirm:${email}:${r.token}` });
    return { ok: true, message: NL_SENT };
  } catch (e) {
    return toActionError(e);
  }
}
const NL_SENT = "Merci ! Si cette adresse n'est pas déjà inscrite, un e-mail de confirmation vient de lui être envoyé (valable 48 h).";

/** Confirmation par bouton (et non à l'ouverture du lien) : les antivirus de messagerie qui visitent les liens ne valident rien. */
export async function confirmNewsletterAction(_: unknown, form: FormData): Promise<ActionResult> {
  const r = await confirmSubscription(String(form.get("t") ?? ""));
  if (r.ok) {
    // E-mail de bienvenue (une seule fois par abonné confirmé), avec ses liens de préférences et de désinscription.
    if (r.justConfirmed && r.subscriber.unsubscribeToken) {
      const t = encodeURIComponent(r.subscriber.unsubscribeToken);
      await sendEmail({ type: "newsletter_welcome", to: r.subscriber.email, data: { preferencesUrl: `${siteUrl()}/newsletter/preferences?t=${t}`, unsubscribeUrl: `${siteUrl()}/newsletter/desinscription?t=${t}` }, idempotencyKey: `newsletter_welcome:${r.subscriber.id}:${r.subscriber.consentAt?.toISOString() ?? ""}` }).catch(() => null);
    }
    return { ok: true, message: "Inscription confirmée. Bienvenue ! Un e-mail récapitulatif vient de vous être envoyé." };
  }
  return { ok: false, error: r.reason === "expired" ? "Ce lien a expiré : inscrivez-vous à nouveau." : "Lien invalide." };
}

export async function unsubscribeNewsletterAction(_: unknown, form: FormData): Promise<ActionResult> {
  const ok = await unsubscribe(String(form.get("t") ?? ""), new Date(), String(form.get("c") ?? "") || null);
  return ok ? { ok: true, message: "Vous êtes désinscrit(e). Vous ne recevrez plus la newsletter." } : { ok: false, error: "Lien invalide." };
}

export async function newsletterPreferencesAction(_: unknown, form: FormData): Promise<ActionResult> {
  const topics = form.getAll("topics").map(String).filter((t): t is Topic => t in TOPICS);
  const prefs: Preferences = { topics, categories: form.getAll("categories").map(String).slice(0, 30), frequency: form.get("frequency") === "mensuelle" ? "mensuelle" : "hebdomadaire" };
  const ok = await updatePreferences(String(form.get("t") ?? ""), prefs);
  if (!ok) return { ok: false, error: "Lien invalide." };
  return { ok: true, message: topics.length ? "Préférences enregistrées." : "Aucun thème choisi : vous êtes désinscrit(e)." };
}

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  subject: z.string().trim().min(3).max(150),
  orderNumber: z.string().trim().max(40).optional(),
  category: z.enum(CONTACT_CATEGORY_VALUES),
  message: z.string().trim().min(10).max(5000),
  website: z.string().max(0).optional(), // pot de miel anti-robot
});

export async function contactAction(_: unknown, form: FormData): Promise<ActionResult> {
  try {
    const ip = clientIp(await headers());
    if (!(await rateLimit(`contact:${ip}`, 3, 600)).ok) return { ok: false, error: "Trop de messages envoyés. Réessayez plus tard." };
    const parsed = contactSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { ok: false, error: "Merci de vérifier les champs du formulaire.", fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
    const d = parsed.data;
    const user = await getCurrentUser();
    const order = d.orderNumber ? await db.order.findFirst({ where: { number: d.orderNumber, email: d.email } }) : null;
    const ticket = await db.$transaction(async (tx) =>
      tx.supportTicket.create({
        data: {
          number: await nextTicketNumber(tx),
          email: d.email,
          name: d.name,
          subject: d.subject,
          category: d.category,
          userId: user?.id,
          orderId: order?.id,
          messages: { create: { body: d.message, authorId: user?.id } },
        },
      }),
    );
    await sendEmail({ type: "contact_received", to: d.email, data: { name: d.name, subject: d.subject, ticketNumber: ticket.number }, idempotencyKey: `contact_received:${ticket.id}` });
    return { ok: true, message: `Message envoyé. Référence : ${ticket.number}` };
  } catch (e) {
    return toActionError(e);
  }
}
