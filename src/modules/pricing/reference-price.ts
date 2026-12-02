/**
 * Prix de référence d'une réduction (art. L112-1-1 du Code de la consommation, directive « Omnibus ») :
 * le prix le plus bas pratiqué pendant les 30 jours qui précèdent l'application de la réduction.
 * Par prudence, les prix promotionnels déjà pratiqués dans cette fenêtre sont aussi pris en compte :
 * le prix barré n'est donc jamais supérieur à un prix réellement payé récemment.
 */

export const REFERENCE_WINDOW_DAYS = 30;

export type PriceChange = { createdAt: Date; oldValueCents: number | null; newValueCents: number | null };

/**
 * @param currentCents prix de base actuel (avant réduction)
 * @param at date de début de la réduction
 * @param history changements du prix de base (tous, triés ou non)
 * @param otherPromoPrices prix promotionnels pratiqués dans la fenêtre (autres promotions, prix promo produit)
 */
export function lowestReferencePrice(currentCents: number, at: Date, history: PriceChange[], otherPromoPrices: number[] = [], now = new Date()): number {
  const start = new Date(at.getTime() - REFERENCE_WINDOW_DAYS * 86_400_000);
  const changes = [...history].filter((h) => h.newValueCents != null).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const candidates: number[] = [];
  // Prix en vigueur au début de la fenêtre : ancienne valeur du premier changement postérieur, sinon le prix actuel.
  const firstAfter = changes.find((c) => c.createdAt > start);
  if (!firstAfter) candidates.push(currentCents);
  else if (firstAfter.oldValueCents != null) candidates.push(firstAfter.oldValueCents);
  // Prix pratiqués pendant la fenêtre (jusqu'au début de la réduction).
  for (const c of changes) if (c.createdAt > start && c.createdAt <= at) candidates.push(c.newValueCents!);
  // Réduction qui commence maintenant ou plus tard : le prix actuel est pratiqué jusque-là.
  if (at >= now || changes.every((c) => c.createdAt <= at)) candidates.push(currentCents);
  for (const p of otherPromoPrices) if (p > 0) candidates.push(p);
  return candidates.length ? Math.min(...candidates) : currentCents;
}
