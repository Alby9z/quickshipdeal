/**
 * Protection contre les doubles commandes / doubles paiements (Stripe SIMULÉ : aucun appel réel).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { supersedePendingCheckouts } from "@/modules/checkout/service";
import { resetDb, makePendingOrder } from "./helpers";

function fakeStripe(state: Record<string, { status: "open" | "complete" | "expired"; payment_status: "paid" | "unpaid" }>) {
  const expired: string[] = [];
  return {
    expired,
    checkout: {
      sessions: {
        retrieve: async (id: string) => ({ id, ...state[id]! }),
        expire: async (id: string) => {
          expired.push(id);
          state[id]!.status = "expired";
          return { id };
        },
      },
    },
  } as never as { expired: string[]; checkout: never };
}

describe("anti double paiement", () => {
  beforeEach(resetDb);

  it("nouvelle tentative : l'ancienne session ouverte est expirée chez Stripe et son stock libéré", async () => {
    const { order, product, quantity } = await makePendingOrder();
    const stripe = fakeStripe({ [order.stripeCheckoutSessionId!]: { status: "open", payment_status: "unpaid" } });
    expect(await supersedePendingCheckouts(stripe as never, { userId: null, email: "CLIENT@example.test" })).toBe(1);
    expect(stripe.expired).toEqual([order.stripeCheckoutSessionId]);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("CANCELLED");
    const inv = await db.inventory.findUniqueOrThrow({ where: { productId: product.id } });
    expect(inv.reserved).toBe(quantity - quantity);
  });

  it("si la session précédente vient d'être payée : nouveau paiement refusé (pas de double débit)", async () => {
    const { order } = await makePendingOrder();
    const stripe = fakeStripe({ [order.stripeCheckoutSessionId!]: { status: "complete", payment_status: "paid" } });
    await expect(supersedePendingCheckouts(stripe as never, { userId: null, email: "client@example.test" })).rejects.toThrow("vient d'être payée");
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING_PAYMENT");
  });

  it("n'affecte pas les commandes d'un autre client", async () => {
    const { order } = await makePendingOrder();
    const stripe = fakeStripe({ [order.stripeCheckoutSessionId!]: { status: "open", payment_status: "unpaid" } });
    expect(await supersedePendingCheckouts(stripe as never, { userId: null, email: "autre@example.test" })).toBe(0);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING_PAYMENT");
  });
});
