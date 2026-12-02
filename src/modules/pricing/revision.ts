/**
 * Révision des prix : prix de vente proposé = coût complet × (1 + majoration), TVA en plus.
 *
 * Vocabulaire (à ne pas confondre) :
 * - coût complet HT = prix d'achat CJ + transport CJ vers la France + frais connus + frais de paiement ;
 * - majoration = (prix HT − coût complet) / coût complet  → l'objectif de l'exploitant est +15 % ;
 * - marge nette = prix HT − coût complet, en euros ; taux de marge nette = marge nette / prix HT.
 *   Une majoration de 15 % correspond à un taux de marge nette d'environ 13 %.
 *
 * Hypothèse prudente : la livraison est offerte (panier ≥ seuil). Chaque article couvre donc seul
 * son transport CJ : le seuil de livraison gratuite ne peut jamais rendre une vente déficitaire.
 * Les frais de port payés par le client sous le seuil sont un bonus, affiché à part.
 */

/** Frais Stripe estimés (cartes européennes) : 1,5 % + 0,25 € par paiement. */
export const PAYMENT_FEE_BPS = 150;
export const PAYMENT_FEE_FIXED_CENTS = 25;

export type RevisionParams = {
  /** Majoration visée en points de base (1500 = +15 %). */
  markupBps: number;
  /** TVA appliquée au prix de vente, en points de base (2000 = 20 %, 0 = franchise). */
  vatBps: number;
  /** Frais fixes connus par article (emballage, etc.), HT. */
  extraCents?: number;
};

export type PaymentFee = (paidCents: number) => number;
export const stripeFee: PaymentFee = (paid) => Math.round((paid * PAYMENT_FEE_BPS) / 10_000) + PAYMENT_FEE_FIXED_CENTS;

/** HT à partir d'un TTC. */
export const netOf = (grossCents: number, vatBps: number) => Math.round((grossCents * 10_000) / (10_000 + vatBps));

export type PriceBreakdown = {
  priceCents: number;
  netCents: number;
  feeCents: number;
  /** Coût complet HT : achat + transport + frais connus + frais de paiement. */
  fullCostCents: number;
  /** Marge nette HT en euros (peut être négative). */
  netMarginCents: number;
  /** Majoration réelle sur le coût complet, en points de base. */
  markupBps: number;
  /** Taux de marge nette sur le prix HT, en points de base. */
  marginRateBps: number;
};

/** Décompose un prix TTC en coût complet, marge nette et majoration réelle. */
export function breakdown(priceCents: number, costCents: number, freightCents: number, params: Pick<RevisionParams, "vatBps" | "extraCents">): PriceBreakdown {
  const netCents = netOf(priceCents, params.vatBps);
  const feeCents = stripeFee(priceCents);
  const fullCostCents = costCents + freightCents + (params.extraCents ?? 0) + feeCents;
  const netMarginCents = netCents - fullCostCents;
  return {
    priceCents,
    netCents,
    feeCents,
    fullCostCents,
    netMarginCents,
    markupBps: fullCostCents > 0 ? Math.round((netMarginCents * 10_000) / fullCostCents) : 0,
    marginRateBps: netCents > 0 ? Math.round((netMarginCents * 10_000) / netCents) : 0,
  };
}

/** Arrondi commercial : au 0,10 € supérieur moins 1 centime (12,31 → 12,39 ; 12,40 → 12,49). Jamais vers le bas. */
export function roundUpCommercial(cents: number) {
  return Math.ceil((cents + 1) / 10) * 10 - 1;
}

/**
 * Prix TTC minimal atteignant la majoration visée sur le coût complet (frais de paiement inclus),
 * puis arrondi commercial vers le haut. Renvoie null si le coût est inconnu.
 */
export function proposePrice(costCents: number | null, freightCents: number | null, params: RevisionParams): number | null {
  if (costCents == null || costCents <= 0 || freightCents == null || freightCents < 0) return null;
  const k = 1 + params.markupBps / 10_000;
  const v = 1 + params.vatBps / 10_000;
  const base = costCents + freightCents + (params.extraCents ?? 0) + PAYMENT_FEE_FIXED_CENTS;
  // P / v − k × (fee% × P) ≥ k × base
  const denom = 1 / v - (k * PAYMENT_FEE_BPS) / 10_000;
  let price = roundUpCommercial(Math.ceil((k * base) / denom));
  // Garde-fou entier (arrondis) : on remonte tant que la majoration n'est pas atteinte.
  for (let i = 0; i < 20 && breakdown(price, costCents, freightCents, params).markupBps < params.markupBps; i++) price = roundUpCommercial(price + 1);
  return price;
}

export type Reliability = "fiable" | "moyenne" | "faible";

export type ReliabilityInput = {
  costCents: number | null;
  freightCents: number | null;
  /** Date de la dernière synchronisation du coût CJ. */
  costSyncedAt: Date | null;
  /** Date d'estimation du transport CJ. */
  freightAt: Date | null;
  /** Des variantes actives n'ont pas de coût connu. */
  variantCostMissing?: boolean;
};

/** Fiabilité des données et liste des manques, pour le tableau de validation. */
export function reliability(d: ReliabilityInput, now = new Date()): { level: Reliability; issues: string[] } {
  const issues: string[] = [];
  const days = (x: Date | null) => (x ? (now.getTime() - x.getTime()) / 86_400_000 : Infinity);
  if (!d.costCents) issues.push("Prix d'achat CJ inconnu");
  if (d.freightCents == null) issues.push("Transport CJ vers la France inconnu");
  if (issues.length) return { level: "faible", issues };
  if (d.variantCostMissing) issues.push("Coût d'une variante inconnu (coût du produit utilisé)");
  if (days(d.costSyncedAt) > 3) issues.push("Coût CJ non synchronisé depuis plus de 3 jours");
  if (days(d.freightAt) > 30) issues.push("Transport estimé il y a plus de 30 jours");
  return { level: issues.length ? "moyenne" : "fiable", issues };
}

/** Variation en points de base entre deux prix (négatif = baisse). */
export const variationBps = (from: number, to: number) => (from > 0 ? Math.round(((to - from) * 10_000) / from) : 0);
