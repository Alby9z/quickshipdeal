import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";

export type SuppressionReason = "complaint" | "hard_bounce" | "suppressed";

/**
 * Coupe tout envoi marketing vers une adresse qui s'est plainte (spam) ou qui est définitivement invalide.
 * - abonné newsletter → « unsubscribed » ;
 * - compte client → marketingOptIn = false (plus de relance panier abandonné).
 * Les e-mails transactionnels (commande, mot de passe…) ne sont pas concernés.
 * Idempotent : un second appel ne change rien.
 */
export async function suppressMarketing(email: string, reason: SuppressionReason, client: Prisma.TransactionClient = db, now = new Date()) {
  const address = email.trim();
  if (!address) return { newsletter: 0, customers: 0 };
  const newsletter = await client.newsletterSubscriber.updateMany({
    where: { email: { equals: address, mode: "insensitive" }, status: { not: "unsubscribed" } },
    data: { status: "unsubscribed", unsubscribedAt: now },
  });
  const customers = await client.customerProfile.updateMany({
    where: { marketingOptIn: true, user: { email: { equals: address, mode: "insensitive" } } },
    data: { marketingOptIn: false },
  });
  if (newsletter.count || customers.count) logger.info({ reason, newsletter: newsletter.count, customers: customers.count }, "Envois marketing coupés pour une adresse");
  return { newsletter: newsletter.count, customers: customers.count };
}
