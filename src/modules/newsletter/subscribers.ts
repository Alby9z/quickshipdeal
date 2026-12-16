import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { randomToken } from "@/lib/utils";

/**
 * Abonnés newsletter (RGPD) :
 * - consentement explicite (case non cochée par défaut), libellé conservé comme preuve ;
 * - double opt-in : statut « pending » jusqu'au clic sur le lien de confirmation (48 h) ;
 * - désinscription et préférences via un lien personnel présent dans chaque e-mail, sans compte ni mot de passe.
 */
export const CONSENT_TEXT = "J'accepte de recevoir les offres et nouveautés de QuickShipDeals par e-mail. Désinscription possible à tout moment.";
export const CONFIRM_TTL_HOURS = 48;
export const RESEND_CONFIRM_AFTER_MS = 10 * 60_000;
export const SOURCES = ["footer", "accueil", "boutique", "page"] as const;
export type Source = (typeof SOURCES)[number];

export const TOPICS = { nouveautes: "Nouveautés", promotions: "Promotions et offres", selection: "Sélections et tendances" } as const;
export type Topic = keyof typeof TOPICS;
export type Preferences = { topics: Topic[]; categories: string[]; frequency: "hebdomadaire" | "mensuelle" };
export const DEFAULT_PREFERENCES: Preferences = { topics: ["nouveautes", "promotions", "selection"], categories: [], frequency: "hebdomadaire" };

export function parsePreferences(v: unknown): Preferences {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Preferences>;
  const topics = Array.isArray(o.topics) ? o.topics.filter((t): t is Topic => t in TOPICS) : DEFAULT_PREFERENCES.topics;
  return { topics, categories: Array.isArray(o.categories) ? o.categories.filter((c) => typeof c === "string").slice(0, 30) : [], frequency: o.frequency === "mensuelle" ? "mensuelle" : "hebdomadaire" };
}

/** Inscription : renvoie le jeton de confirmation à envoyer (null si déjà confirmé). Message identique dans tous les cas côté client. */
export async function subscribe(email: string, source: Source, ip: string | null, now = new Date()) {
  const existing = await db.newsletterSubscriber.findUnique({ where: { email } });
  if (existing?.status === "confirmed") return { token: null, alreadyConfirmed: true };
  // Demande répétée : pas de nouvel e-mail de confirmation pendant 10 minutes (anti-abus), le lien envoyé reste valable.
  if (existing?.status === "pending" && existing.confirmTokenExpiresAt && existing.confirmTokenExpiresAt > now && now.getTime() - existing.updatedAt.getTime() < RESEND_CONFIRM_AFTER_MS) {
    return { token: null, alreadyConfirmed: false, throttled: true };
  }
  const token = randomToken();
  const data = {
    status: "pending", confirmToken: token, confirmTokenExpiresAt: new Date(now.getTime() + CONFIRM_TTL_HOURS * 3_600_000),
    consentSource: source, consentIp: ip, consentText: CONSENT_TEXT, unsubscribedAt: null,
  };
  await db.newsletterSubscriber.upsert({
    where: { email },
    create: { email, ...data, unsubscribeToken: randomToken(), preferences: DEFAULT_PREFERENCES },
    update: { ...data, unsubscribeToken: existing?.unsubscribeToken ?? randomToken() },
  });
  return { token, alreadyConfirmed: false };
}

export async function confirmSubscription(token: string, now = new Date()) {
  const sub = await db.newsletterSubscriber.findUnique({ where: { confirmToken: token } });
  if (!sub) return { ok: false as const, reason: "invalid" as const };
  if (sub.status === "confirmed") return { ok: true as const, subscriber: sub, justConfirmed: false };
  if (sub.confirmTokenExpiresAt && sub.confirmTokenExpiresAt < now) return { ok: false as const, reason: "expired" as const };
  const updated = await db.newsletterSubscriber.update({ where: { id: sub.id }, data: { status: "confirmed", consentAt: now, confirmTokenExpiresAt: null, unsubscribeToken: sub.unsubscribeToken ?? randomToken() } });
  return { ok: true as const, subscriber: updated, justConfirmed: true };
}

/** Désinscription par jeton. campaignId (lien ?c= de l'e-mail) attribue la désinscription à la campagne (statistiques). */
export async function unsubscribe(token: string, now = new Date(), campaignId?: string | null) {
  const sub = await db.newsletterSubscriber.findFirst({ where: { OR: [{ unsubscribeToken: token }, { confirmToken: token }] } });
  if (!sub) return false;
  if (sub.status !== "unsubscribed") await db.newsletterSubscriber.update({ where: { id: sub.id }, data: { status: "unsubscribed", unsubscribedAt: now } });
  if (campaignId) await db.newsletterDelivery.updateMany({ where: { campaignId, email: sub.email, unsubscribedAt: null }, data: { unsubscribedAt: now } });
  return true;
}

export async function findByPreferenceToken(token: string) {
  return token ? db.newsletterSubscriber.findUnique({ where: { unsubscribeToken: token } }) : null;
}

export async function updatePreferences(token: string, prefs: Preferences) {
  const sub = await findByPreferenceToken(token);
  if (!sub) return false;
  // Aucun thème coché = plus aucun e-mail : c'est une désinscription.
  const unsubscribed = prefs.topics.length === 0;
  await db.newsletterSubscriber.update({ where: { id: sub.id }, data: { preferences: prefs as unknown as Prisma.InputJsonValue, ...(unsubscribed ? { status: "unsubscribed", unsubscribedAt: new Date() } : {}) } });
  return true;
}

export async function subscriberStats() {
  const rows = await db.newsletterSubscriber.groupBy({ by: ["status"], _count: true });
  const n = (s: string) => rows.find((r) => r.status === s)?._count ?? 0;
  return { pending: n("pending"), confirmed: n("confirmed"), unsubscribed: n("unsubscribed"), total: rows.reduce((a, r) => a + r._count, 0) };
}

/** Export des seuls abonnés ayant confirmé (consentement prouvé), au format CSV. */
export async function confirmedSubscribersCsv() {
  const rows = await db.newsletterSubscriber.findMany({ where: { status: "confirmed" }, orderBy: { consentAt: "asc" }, select: { email: true, consentAt: true, consentSource: true, preferences: true } });
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const lines = rows.map((r) => { const p = parsePreferences(r.preferences); return [q(r.email), r.consentAt?.toISOString() ?? "", r.consentSource ?? "", q(p.topics.join(",")), q(p.categories.join(",")), p.frequency].join(";"); });
  return { count: rows.length, csv: "﻿" + ["email;consentement_le;source;themes;categories;frequence", ...lines].join("\n") };
}
