import { netOf, stripeFee } from "./revision";
import { priceFromMarginRule } from "./pricing";

/**
 * MOTEUR DE MARGE COMMUN À TOUS LES FOURNISSEURS (CJdropshipping, AliExpress, et les suivants).
 *
 * Un seul calcul, une seule règle : aucun fournisseur n'a sa propre formule.
 *
 * 1. Prix de vente conseillé = règle de marge du fournisseur appliquée au coût d'achat en euros
 *    (`priceFromMarginRule` : coût × (1 + pourcentage) ou coût + montant fixe, TVA du régime choisi,
 *    arrondi commercial au x,90 € supérieur).
 * 2. Contrôle « aucune vente à perte » : pour la variante la MOINS rentable, avec le transport fournisseur
 *    de la variante la plus lourde et la livraison supposée OFFERTE (panier ≥ seuil), la marge nette
 *    (prix HT − coût − transport − frais Stripe 1,5 % + 0,25 €) doit atteindre MIN_MARGIN_CENTS.
 *
 * Ces fonctions sont pures (aucun accès base ni réseau) : elles sont testées une fois pour toutes,
 * et chaque connecteur fournisseur ne fait que leur passer ses coûts et son transport en euros.
 */

/** Marge nette minimale visée par article après transport et frais de paiement (1,00 €). */
export const MIN_MARGIN_CENTS = 100;

export type MarginRule = { type: string; value: number };

/**
 * Marge nette estimée (centimes) pour 1 article commandé seul :
 * (prix + frais de port payés par le client) HT − coût − transport fournisseur − frais de paiement.
 */
export function estimatedMarginCents(priceTtcCents: number, vatBps: number, costCents: number, freightCents: number, customerShippingTtcCents = 0) {
  const paid = priceTtcCents + customerShippingTtcCents;
  return netOf(paid, vatBps) - costCents - freightCents - stripeFee(paid);
}

/** Frais de port payés par le client pour une commande d'un seul article (tarif France actif le moins cher). */
export function customerShippingCents(rate: { priceCents: number; freeAboveCents: number | null } | null, priceTtcCents: number) {
  if (!rate) return 0;
  return rate.freeAboveCents != null && priceTtcCents >= rate.freeAboveCents ? 0 : rate.priceCents;
}

/** Variante la plus lourde (repli : la première) : c'est elle qui coûte le plus cher à expédier. */
export function heaviestVariant<T extends { weightGrams?: number | null }>(variants: T[]): T | undefined {
  return [...variants].sort((a, b) => (b.weightGrams ?? 0) - (a.weightGrams ?? 0))[0];
}

export type OfferLine = { costCents: number; priceCents: number; marginCents: number };
export type OfferEvaluation =
  | { ok: true; lines: OfferLine[]; worst: OfferLine }
  | { ok: false; reason: string; lines: OfferLine[]; worst: OfferLine | null };

/**
 * Évalue une offre fournisseur avec le moteur commun : prix conseillé de chaque variante
 * et contrôle de marge sur la moins rentable (livraison offerte supposée).
 */
export function evaluateSupplierOffer(input: { variantCostsCents: number[]; freightCents: number; rule: MarginRule; vatBps: number; minMarginCents?: number }): OfferEvaluation {
  const min = input.minMarginCents ?? MIN_MARGIN_CENTS;
  if (input.rule.type === "none") return { ok: false, reason: "règle de marge du fournisseur non définie", lines: [], worst: null };
  const lines = input.variantCostsCents.map((cost) => {
    const price = priceFromMarginRule(cost, input.rule, input.vatBps) ?? 0;
    return { costCents: cost, priceCents: price, marginCents: estimatedMarginCents(price, input.vatBps, cost, input.freightCents) };
  });
  if (!lines.length) return { ok: false, reason: "aucune variante avec un prix d'achat", lines, worst: null };
  const worst = [...lines].sort((a, b) => a.marginCents - b.marginCents)[0]!;
  if (worst.marginCents < min) {
    return { ok: false, reason: `marge insuffisante après transport (${(worst.marginCents / 100).toFixed(2)} €, transport ${(input.freightCents / 100).toFixed(2)} €)`, lines, worst };
  }
  return { ok: true, lines, worst };
}

/**
 * Règle de marge à appliquer à un fournisseur : la sienne si elle est définie, sinon la règle de référence
 * (celle du fournisseur historique, CJ). Garantit qu'un nouveau fournisseur ne crée jamais de grille à part.
 */
export function effectiveMarginRule(own: MarginRule, reference: MarginRule | null): MarginRule {
  if (own.type !== "none") return own;
  return reference && reference.type !== "none" ? reference : own;
}
