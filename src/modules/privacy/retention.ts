import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { getSetting } from "@/modules/settings/service";

const DAY = 86_400_000;

/**
 * Durées de conservation appliquées automatiquement (en jours).
 * Elles reprennent la politique de confidentialité (brouillon) : sécurité 12 mois, panier 60 jours, etc.
 * Ne sont JAMAIS touchés ici : commandes, paiements, remboursements, factures (10 ans, Code de commerce),
 * comptes clients, demandes de SAV et tickets (durée de la relation + 5 ans : décision de l'exploitant).
 */
export const RETENTION_DAYS = {
  /** Sessions de connexion expirées. */
  expiredSessions: 1,
  /** Jetons de vérification (e-mail, mot de passe, 2FA) expirés. */
  expiredVerifications: 1,
  /** Compteurs anti-abus (limitation des tentatives). */
  rateLimits: 1,
  /** Paniers sans compte inactifs, et paniers convertis ou fusionnés (cookie panier : 60 jours). */
  carts: 60,
  /** Produits consultés récemment. */
  recentlyViewed: 90,
  /** Inscriptions newsletter jamais confirmées (aucun consentement). */
  unconfirmedNewsletter: 30,
  /** Contenu des e-mails envoyés (données de rendu) : utile seulement pour les nouvelles tentatives (48 h). */
  emailPayload: 30,
  /** Journal des e-mails (destinataire, objet, statut). */
  emailLog: 395,
  /** Événements de webhook déjà traités (anti-doublon ; Stripe et Resend réessaient au plus 3 jours). */
  webhookEvents: 90,
  /** Notifications de l'espace admin et client. */
  notifications: 365,
  /** Adresse IP dans le journal d'audit (le journal lui-même est conservé). */
  auditIp: 365,
} as const;

export type PurgeReport = Record<keyof typeof RETENTION_DAYS, number>;

function cutoffs(now: Date) {
  return Object.fromEntries(Object.entries(RETENTION_DAYS).map(([k, d]) => [k, new Date(now.getTime() - d * DAY)])) as Record<keyof typeof RETENTION_DAYS, Date>;
}

function wheres(now: Date) {
  const c = cutoffs(now);
  return {
    expiredSessions: { expiresAt: { lt: c.expiredSessions } } satisfies Prisma.SessionWhereInput,
    expiredVerifications: { expiresAt: { lt: c.expiredVerifications } } satisfies Prisma.VerificationWhereInput,
    rateLimits: { lastRequest: { lt: BigInt(c.rateLimits.getTime()) } } satisfies Prisma.RateLimitWhereInput,
    carts: { updatedAt: { lt: c.carts }, OR: [{ userId: null }, { status: { in: ["converted", "merged"] } }] } satisfies Prisma.CartWhereInput,
    recentlyViewed: { viewedAt: { lt: c.recentlyViewed } } satisfies Prisma.RecentlyViewedWhereInput,
    unconfirmedNewsletter: { status: "pending", createdAt: { lt: c.unconfirmedNewsletter } } satisfies Prisma.NewsletterSubscriberWhereInput,
    // Seuls les e-mails dans un état final perdent leur contenu ; un e-mail encore à renvoyer le garde.
    emailPayload: { createdAt: { lt: c.emailPayload }, NOT: { payload: { equals: Prisma.DbNull } }, status: { in: ["SENT", "DELIVERED", "BOUNCED", "FAILED", "SKIPPED_NOT_CONFIGURED"] } } satisfies Prisma.EmailLogWhereInput,
    emailLog: { createdAt: { lt: c.emailLog } } satisfies Prisma.EmailLogWhereInput,
    webhookEvents: { processedAt: { lt: c.webhookEvents } } satisfies Prisma.ProcessedWebhookEventWhereInput,
    notifications: { createdAt: { lt: c.notifications } } satisfies Prisma.NotificationWhereInput,
    auditIp: { createdAt: { lt: c.auditIp }, ipAddress: { not: null } } satisfies Prisma.AuditLogWhereInput,
  };
}

/** Ce que la purge supprimerait (lecture seule). */
export async function previewPurge(now = new Date()): Promise<PurgeReport> {
  const w = wheres(now);
  const [expiredSessions, expiredVerifications, rateLimits, carts, recentlyViewed, unconfirmedNewsletter, emailPayload, emailLog, webhookEvents, notifications, auditIp] = await Promise.all([
    db.session.count({ where: w.expiredSessions }),
    db.verification.count({ where: w.expiredVerifications }),
    db.rateLimit.count({ where: w.rateLimits }),
    db.cart.count({ where: w.carts }),
    db.recentlyViewed.count({ where: w.recentlyViewed }),
    db.newsletterSubscriber.count({ where: w.unconfirmedNewsletter }),
    db.emailLog.count({ where: w.emailPayload }),
    db.emailLog.count({ where: w.emailLog }),
    db.processedWebhookEvent.count({ where: w.webhookEvents }),
    db.notification.count({ where: w.notifications }),
    db.auditLog.count({ where: w.auditIp }),
  ]);
  return { expiredSessions, expiredVerifications, rateLimits, carts, recentlyViewed, unconfirmedNewsletter, emailPayload, emailLog, webhookEvents, notifications, auditIp };
}

/** Applique les durées de conservation. Chaque étape est indépendante et idempotente. */
export async function applyPurge(now = new Date()): Promise<PurgeReport> {
  const w = wheres(now);
  const report = {} as PurgeReport;
  report.expiredSessions = (await db.session.deleteMany({ where: w.expiredSessions })).count;
  report.expiredVerifications = (await db.verification.deleteMany({ where: w.expiredVerifications })).count;
  report.rateLimits = (await db.rateLimit.deleteMany({ where: w.rateLimits })).count;
  report.carts = (await db.cart.deleteMany({ where: w.carts })).count; // lignes de panier supprimées en cascade
  report.recentlyViewed = (await db.recentlyViewed.deleteMany({ where: w.recentlyViewed })).count;
  report.unconfirmedNewsletter = (await db.newsletterSubscriber.deleteMany({ where: w.unconfirmedNewsletter })).count;
  report.emailPayload = (await db.emailLog.updateMany({ where: w.emailPayload, data: { payload: Prisma.DbNull } })).count;
  report.emailLog = (await db.emailLog.deleteMany({ where: w.emailLog })).count;
  report.webhookEvents = (await db.processedWebhookEvent.deleteMany({ where: w.webhookEvents })).count;
  report.notifications = (await db.notification.deleteMany({ where: w.notifications })).count;
  report.auditIp = (await db.auditLog.updateMany({ where: w.auditIp, data: { ipAddress: null } })).count;
  return report;
}

/**
 * Tâche planifiée. Tant que l'exploitant n'a pas activé la purge (Paramètres → Conservation des données),
 * elle ne fait que compter ce qui serait supprimé : aucune donnée n'est modifiée.
 */
export async function retentionPurge(now = new Date()) {
  const { purgeEnabled } = await getSetting("privacy");
  if (!purgeEnabled) return { applied: false, wouldPurge: await previewPurge(now) };
  const purged = await applyPurge(now);
  if (Object.values(purged).some((n) => n > 0)) logger.info({ purged }, "Purge RGPD appliquée");
  return { applied: true, purged };
}
