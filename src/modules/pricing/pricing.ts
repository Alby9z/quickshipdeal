import { MoneyError, assertCents, marginCents, marginRateBps, percentOf } from "@/lib/money";

export type PromotionInput = {
  type: "PERCENT" | "FIXED" | "FREE_SHIPPING";
  value: number;
  startsAt: Date;
  endsAt: Date | null;
  isActive: boolean;
  /** Variantes concernées (vide = toutes). */
  variantIds?: string[];
  /** Prix de référence (le plus bas des 30 jours précédant la promotion), produit. */
  referencePriceCents?: number | null;
  /** Prix de référence par variante ayant un prix propre. */
  variantReferences?: Record<string, number> | null;
};

export type PriceInput = {
  priceCents: number;
  salePriceCents: number | null;
  saleStartsAt: Date | null;
  saleEndsAt: Date | null;
  /** Prix de référence du prix promo produit (le plus bas des 30 jours précédents). */
  saleReferenceCents?: number | null;
  costPriceCents: number;
  vatRateBps: number;
  promotions?: PromotionInput[];
};

export type EffectivePrice = {
  /** Prix payé par le client (TTC si TVA collectée). */
  unitCents: number;
  /**
   * Prix de référence barré : le prix le plus bas pratiqué dans les 30 jours précédant la réduction
   * (art. L112-1-1 du Code de la consommation). Uniquement quand une réduction réelle est active.
   */
  compareAtCents: number | null;
  onSale: boolean;
  discountPercent: number | null;
};

function inWindow(now: Date, start: Date | null, end: Date | null) {
  return (!start || start <= now) && (!end || end > now);
}

export const isPromotionLive = (promo: Pick<PromotionInput, "isActive" | "startsAt" | "endsAt">, now = new Date()) => promo.isActive && inWindow(now, promo.startsAt, promo.endsAt);

/** Liens produit ↔ promotion (Prisma) → entrées de calcul. */
export function promoInputs(links: { promotion: Omit<PromotionInput, "variantIds" | "referencePriceCents" | "variantReferences">; variantIds?: string[]; referencePriceCents?: number | null; variantReferences?: unknown }[]): PromotionInput[] {
  return links.map((l) => ({ ...l.promotion, variantIds: l.variantIds ?? [], referencePriceCents: l.referencePriceCents ?? null, variantReferences: (l.variantReferences as Record<string, number> | null) ?? null }));
}

/**
 * Prix effectif à un instant donné : le meilleur entre prix promo produit et promotions actives.
 * Avec `variant`, le calcul part du prix propre de la variante et ne retient que les promotions qui la concernent.
 * Le prix barré est le prix de référence des 30 derniers jours : jamais un prix gonflé ni un prix jamais pratiqué.
 */
export function effectivePrice(p: PriceInput, now = new Date(), variant?: { id: string; priceCents: number | null } | null): EffectivePrice {
  const ownVariantPrice = variant?.priceCents != null && variant.priceCents !== p.priceCents;
  const base = ownVariantPrice ? variant!.priceCents! : p.priceCents;
  let best = base;
  let reference = base;
  if (!ownVariantPrice && p.salePriceCents != null && p.salePriceCents < base && inWindow(now, p.saleStartsAt, p.saleEndsAt)) {
    best = p.salePriceCents;
    reference = Math.min(base, p.saleReferenceCents ?? base);
  }
  for (const promo of p.promotions ?? []) {
    if (!isPromotionLive(promo, now)) continue;
    if (variant && promo.variantIds?.length && !promo.variantIds.includes(variant.id)) continue;
    if (!variant && promo.variantIds?.length) continue; // promotion réservée à certaines variantes : pas sur le prix « à partir de »
    let candidate = base;
    if (promo.type === "PERCENT") candidate = base - percentOf(base, promo.value);
    else if (promo.type === "FIXED") candidate = base - promo.value;
    else continue;
    if (candidate >= 0 && candidate < best) {
      best = candidate;
      const ref = ownVariantPrice ? promo.variantReferences?.[variant!.id] : promo.referencePriceCents;
      reference = Math.min(base, ref ?? base);
    }
  }
  // Pas de réduction affichée si le prix payé n'est pas inférieur au prix de référence.
  const onSale = best < reference;
  return {
    unitCents: best,
    compareAtCents: onSale ? reference : null,
    onSale,
    discountPercent: onSale ? Math.round(((reference - best) / reference) * 100) : null,
  };
}

export type PriceValidation = { errors: string[]; warnings: string[] };

/** Contrôle des prix incohérents avant enregistrement. */
export function validatePricing(p: {
  priceCents: number;
  costPriceCents: number;
  salePriceCents?: number | null;
  compareAtCents?: number | null;
  vatRateBps: number;
  saleStartsAt?: Date | null;
  saleEndsAt?: Date | null;
}): PriceValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  try {
    assertCents(p.priceCents, "Prix de vente");
    assertCents(p.costPriceCents, "Prix d'achat");
    if (p.salePriceCents != null) assertCents(p.salePriceCents, "Prix promotionnel");
    if (p.compareAtCents != null) assertCents(p.compareAtCents, "Ancien prix");
  } catch (e) {
    if (e instanceof MoneyError) errors.push(e.message);
    else throw e;
  }
  if (p.priceCents === 0) errors.push("Le prix de vente ne peut pas être nul.");
  if (p.salePriceCents != null && p.salePriceCents >= p.priceCents)
    errors.push("Le prix promotionnel doit être inférieur au prix de vente.");
  if (p.saleStartsAt && p.saleEndsAt && p.saleEndsAt <= p.saleStartsAt)
    errors.push("La fin de la promotion doit être postérieure à son début.");
  if (p.compareAtCents != null && p.compareAtCents <= p.priceCents)
    errors.push("L'ancien prix barré doit être supérieur au prix de vente (il doit correspondre à un prix réellement pratiqué).");
  if (p.vatRateBps < 0 || p.vatRateBps > 10000) errors.push("Taux de TVA invalide.");
  if (errors.length === 0) {
    const m = marginCents(p.salePriceCents ?? p.priceCents, p.costPriceCents, p.vatRateBps);
    if (m < 0) warnings.push("Vente à perte : le prix HT est inférieur au prix d'achat.");
    else if (p.costPriceCents > 0 && marginRateBps(p.salePriceCents ?? p.priceCents, p.costPriceCents, p.vatRateBps) < 1000)
      warnings.push("Marge inférieure à 10 %.");
    if (p.costPriceCents === 0) warnings.push("Prix d'achat non renseigné : la marge ne peut pas être calculée.");
  }
  return { errors, warnings };
}

/** Règle de marge fournisseur : prix de vente conseillé à partir du coût. */
export function priceFromMarginRule(costCents: number, rule: { type: string; value: number }, vatRateBps: number): number | null {
  if (rule.type === "none") return null;
  let net: number;
  if (rule.type === "percent") net = costCents + percentOf(costCents, rule.value);
  else if (rule.type === "fixed") net = costCents + rule.value;
  else return null;
  const gross = net + percentOf(net, vatRateBps);
  // Arrondi commercial à 0,90 € supérieur (ex. 12,34 → 12,90)
  const euros = Math.floor(gross / 100);
  const candidate = euros * 100 + 90;
  return candidate >= gross ? candidate : candidate + 100;
}

/** TVA effective selon le régime choisi. En franchise, aucune TVA n'est collectée. */
export function applicableVatBps(productRateBps: number, vatMode: "UNCONFIGURED" | "FRANCHISE" | "STANDARD") {
  return vatMode === "STANDARD" ? productRateBps : 0;
}
