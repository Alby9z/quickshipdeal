import "server-only";
import { unstable_cache } from "next/cache";
import type Stripe from "stripe";
import { stripeClient } from "@/integrations/stripe/client";
import { logger } from "@/lib/logger";

/**
 * Moyens de paiement réellement proposés par Stripe Checkout.
 *
 * La session Checkout (modules/checkout/service.ts) ne fixe pas `payment_method_types` : Stripe applique
 * la configuration de moyens de paiement PAR DÉFAUT du compte. On lit donc cette configuration pour
 * n'afficher que ce qui est vraiment actif ; en cas de doute (Stripe injoignable, clé absente), on
 * n'affiche rien plutôt qu'un moyen de paiement non garanti.
 */
export type PaymentMethodKey = "card" | "apple_pay" | "google_pay" | "paypal";

type MethodState = { available?: boolean; display_preference?: { value?: string } } | undefined;

function isOn(m: MethodState) {
  return Boolean(m?.available) && m?.display_preference?.value === "on";
}

/** Choisit la configuration utilisée par Checkout (celle par défaut et active) et en extrait les moyens affichables. */
export function acceptedFromConfigurations(configs: Pick<Stripe.PaymentMethodConfiguration, "is_default" | "active" | "card" | "apple_pay" | "google_pay" | "paypal">[]): PaymentMethodKey[] {
  const cfg = configs.find((c) => c.is_default && c.active);
  if (!cfg) return [];
  const out: PaymentMethodKey[] = [];
  if (isOn(cfg.card)) out.push("card");
  // Apple Pay et Google Pay passent par la carte : sans carte active, ils ne sont pas proposés.
  if (out.includes("card") && isOn(cfg.apple_pay)) out.push("apple_pay");
  if (out.includes("card") && isOn(cfg.google_pay)) out.push("google_pay");
  if (isOn(cfg.paypal)) out.push("paypal");
  return out;
}

async function fetchAccepted(): Promise<PaymentMethodKey[]> {
  const stripe = stripeClient();
  if (!stripe) return [];
  try {
    const list = await stripe.paymentMethodConfigurations.list({ limit: 20 });
    return acceptedFromConfigurations(list.data);
  } catch (e) {
    logger.warn({ err: (e as Error).message }, "Stripe : lecture des moyens de paiement impossible, aucun logo affiché");
    return [];
  }
}

/** Mis en cache 6 h : un changement dans le tableau de bord Stripe apparaît au plus tard 6 h après. */
export const getAcceptedPaymentMethods = unstable_cache(fetchAccepted, ["stripe-accepted-payment-methods"], { revalidate: 6 * 3600, tags: ["stripe-payment-methods"] });
