import { netFromGross } from "@/lib/money";
import { stripeFee } from "@/modules/pricing/revision";

/**
 * Garde-fou « jamais de vente à perte » pour les codes promo.
 *
 * Un code n'est appliqué que si la commande, remise déduite, couvre encore son coût complet HT :
 * prix d'achat fournisseur + transport fournisseur vers la France (par exemplaire, hypothèse prudente)
 * + frais de paiement estimés. La livraison payée par le client compte en recette (HT), la livraison
 * offerte n'en apporte aucune. Si un coût est inconnu (prix d'achat à 0, transport non calculé),
 * le code est refusé : on ne prend pas le risque.
 */
export type GuardLine = {
  /** Montant TTC de la ligne après remise (prix × quantité − part de remise). */
  grossAfterDiscountCents: number;
  quantity: number;
  vatRateBps: number;
  /** Prix d'achat HT unitaire (0 ou moins = inconnu). */
  costCents: number;
  /** Transport fournisseur HT unitaire ; null = inconnu. */
  freightCents: number | null;
};

export type MarginCheck = { ok: boolean; netMarginCents: number; reason: "unknown_cost" | "loss" | null };

export function couponMarginCheck(lines: GuardLine[], shippingCents: number, shippingVatBps: number, totalCents: number): MarginCheck {
  if (lines.some((l) => l.costCents <= 0 || l.freightCents == null || l.freightCents < 0)) {
    return { ok: false, netMarginCents: 0, reason: "unknown_cost" };
  }
  const revenue = lines.reduce((a, l) => a + netFromGross(l.grossAfterDiscountCents, l.vatRateBps), 0) + netFromGross(shippingCents, shippingVatBps);
  const cost = lines.reduce((a, l) => a + (l.costCents + (l.freightCents ?? 0)) * l.quantity, 0) + (totalCents > 0 ? stripeFee(totalCents) : 0);
  const netMarginCents = revenue - cost;
  return { ok: netMarginCents >= 0, netMarginCents, reason: netMarginCents >= 0 ? null : "loss" };
}

export const COUPON_MARGIN_ERROR =
  "Ce code ne s'applique pas à ce panier : certains articles sont déjà proposés à leur prix le plus juste.";
