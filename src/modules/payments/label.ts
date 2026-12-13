import type { PaymentMethodKey } from "./accepted-methods";

/**
 * Libellé court des moyens de paiement réellement actifs (« Carte bancaire et Apple Pay », etc.).
 * Sans liste (Stripe injoignable), on reste générique pour ne rien promettre de faux.
 */
export function paymentMethodsLabel(methods: PaymentMethodKey[]): string {
  const names: string[] = [];
  if (methods.includes("card")) names.push("Carte bancaire");
  if (methods.includes("apple_pay")) names.push("Apple Pay");
  if (methods.includes("google_pay")) names.push("Google Pay");
  if (methods.includes("paypal")) names.push("PayPal");
  if (names.length === 0) return "Carte bancaire";
  const last = names.pop()!;
  return names.length ? `${names.join(", ")} et ${last}` : last;
}
