import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Classement des meilleures ventes, calculé uniquement à partir de ventes réellement payées :
 * - commandes payées (paidAt renseigné, paiement réussi ou partiellement remboursé) ;
 * - hors commandes annulées, remboursées en totalité, paiements échoués ;
 * - hors commandes de test (marquées dans l'admin, session Stripe de test « cs_test_ », adresses de test).
 * Si la boutique n'a pas assez de ventes, aucun classement n'est fabriqué.
 */

export const BESTSELLER_MIN_ORDERS = 3;
export const BESTSELLER_DEFAULT_DAYS = 90;

const TEST_EMAIL = /(@example\.(test|com|org)|\.test)$/i;

export function realPaidOrderWhere(since: Date | null): Prisma.OrderWhereInput {
  return {
    paidAt: since ? { not: null, gte: since } : { not: null },
    paymentStatus: { in: ["SUCCEEDED", "PARTIALLY_REFUNDED"] },
    status: { notIn: ["PENDING_PAYMENT", "CANCELLED", "REFUNDED"] },
    isTest: false,
    NOT: [{ stripeCheckoutSessionId: { startsWith: "cs_test_" } }],
  };
}

export type BestsellerEntry = { productId: string; quantity: number; orders: number };
export type BestsellerRanking = { enough: boolean; paidOrders: number; days: number | null; entries: BestsellerEntry[] };

export async function bestsellerRanking(opts: { days?: number | null; minOrders?: number; now?: Date } = {}): Promise<BestsellerRanking> {
  const days = opts.days === undefined ? BESTSELLER_DEFAULT_DAYS : opts.days;
  const since = days ? new Date((opts.now ?? new Date()).getTime() - days * 86_400_000) : null;
  const orders = await db.order.findMany({
    where: realPaidOrderWhere(since),
    select: { email: true, items: { where: { productId: { not: null } }, select: { productId: true, quantity: true } } },
  });
  const real = orders.filter((o) => !TEST_EMAIL.test(o.email));
  const byProduct = new Map<string, BestsellerEntry>();
  for (const o of real) {
    const seen = new Set<string>();
    for (const i of o.items) {
      const e = byProduct.get(i.productId!) ?? { productId: i.productId!, quantity: 0, orders: 0 };
      e.quantity += i.quantity;
      if (!seen.has(i.productId!)) e.orders++;
      seen.add(i.productId!);
      byProduct.set(i.productId!, e);
    }
  }
  const entries = [...byProduct.values()].sort((a, b) => b.quantity - a.quantity || b.orders - a.orders);
  return { enough: real.length >= (opts.minOrders ?? BESTSELLER_MIN_ORDERS), paidOrders: real.length, days, entries };
}
