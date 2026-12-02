import "server-only";
import type { DiscountType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { formatEuros, percentOf } from "@/lib/money";
import { audit } from "@/modules/audit/service";
import { getSetting } from "@/modules/settings/service";
import { REFERENCE_WINDOW_DAYS, lowestReferencePrice } from "@/modules/pricing/reference-price";

type Tx = Prisma.TransactionClient | typeof db;

/** Marge nette estimée d'un article vendu seul, livraison offerte : HT − achat − transport − frais Stripe (1,5 % + 0,25 €). */
export function promoMarginCents(priceTtcCents: number, vatBps: number, costCents: number, freightCents: number) {
  const net = Math.round((priceTtcCents * 10_000) / (10_000 + vatBps));
  const fee = Math.round((priceTtcCents * 150) / 10_000) + 25;
  return net - costCents - freightCents - fee;
}

export type PromotionInput = {
  id?: string | null;
  name: string;
  description?: string | null;
  type: DiscountType;
  value: number;
  startsAt: Date;
  endsAt: Date | null;
  isActive: boolean;
  isFeatured?: boolean;
  badgeLabel?: string | null;
  /** Produits concernés ; variantIds vide = toutes les variantes. */
  items: { productId: string; variantIds: string[] }[];
};

export function discounted(base: number, type: DiscountType, value: number) {
  if (type === "PERCENT") return base - percentOf(base, value);
  if (type === "FIXED") return base - value;
  return base;
}

/** Prix promotionnels pratiqués dans la fenêtre de 30 jours, hors promotion en cours d'édition. */
async function otherPromoPrices(tx: Tx, productId: string, base: number, at: Date, excludeId?: string | null) {
  const start = new Date(at.getTime() - REFERENCE_WINDOW_DAYS * 86_400_000);
  const links = await tx.promotionProduct.findMany({
    where: { productId, ...(excludeId ? { promotionId: { not: excludeId } } : {}), promotion: { isActive: true, startsAt: { lt: at }, OR: [{ endsAt: null }, { endsAt: { gt: start } }] } },
    include: { promotion: true },
  });
  const sales = await tx.priceHistory.findMany({ where: { productId, field: "salePriceCents", createdAt: { gt: start, lte: at }, newValueCents: { not: null } }, select: { newValueCents: true } });
  return [...links.map((l) => discounted(base, l.promotion.type, l.promotion.value)), ...sales.map((s) => s.newValueCents!)];
}

/** Prix de référence (plus bas prix des 30 jours avant `at`) du produit ou d'une variante à prix propre. */
export async function referencePrice(tx: Tx, productId: string, variantId: string | null, currentCents: number, at: Date, excludePromotionId?: string | null) {
  const history = await tx.priceHistory.findMany({ where: { productId, variantId, field: "priceCents" }, select: { createdAt: true, oldValueCents: true, newValueCents: true } });
  return lowestReferencePrice(currentCents, at, history, variantId ? [] : await otherPromoPrices(tx, productId, currentCents, at, excludePromotionId));
}

/** Transport CJ estimé (journal d'import), pour vérifier qu'une promotion ne fait pas vendre à perte. */
async function freightCents(productId: string) {
  const logs = await db.auditLog.findMany({ where: { action: { in: ["supplier.cj_curated_item", "supplier.cj_discovery_item"] } }, orderBy: { createdAt: "desc" }, select: { changes: true } });
  for (const l of logs) {
    const c = l.changes as { productId?: string; freightCents?: number } | null;
    if (c?.productId === productId && typeof c.freightCents === "number") return c.freightCents;
  }
  return null;
}

export type PromotionCheck = { errors: string[]; warnings: string[]; references: Map<string, { product: number; variants: Record<string, number> }> };

/**
 * Contrôle d'une promotion avant enregistrement :
 * - réduction réelle : prix promo strictement inférieur au prix de référence des 30 derniers jours ;
 * - aucune vente à perte : coût d'achat + transport CJ + frais de paiement couverts, livraison offerte.
 */
export async function checkPromotion(input: PromotionInput, tx: Tx = db): Promise<PromotionCheck> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const references: PromotionCheck["references"] = new Map();
  if (!input.name.trim()) errors.push("Nom requis.");
  if (input.type === "FREE_SHIPPING") errors.push("Une promotion produit doit être en % ou en montant fixe.");
  if (input.type === "PERCENT" && (input.value < 100 || input.value > 9000)) errors.push("Le pourcentage doit être compris entre 1 et 90 %.");
  if (input.type === "FIXED" && input.value <= 0) errors.push("Le montant de la réduction doit être positif.");
  if (input.endsAt && input.endsAt <= input.startsAt) errors.push("La date de fin doit être postérieure à la date de début.");
  if (errors.length) return { errors, warnings, references };

  const tax = await getSetting("tax");
  const products = await tx.product.findMany({
    where: { id: { in: input.items.map((i) => i.productId) } },
    select: { id: true, name: true, priceCents: true, costPriceCents: true, vatRateBps: true, variants: { where: { isActive: true }, select: { id: true, name: true, priceCents: true, costPriceCents: true } } },
  });
  for (const item of input.items) {
    const p = products.find((x) => x.id === item.productId);
    if (!p) { errors.push("Produit introuvable."); continue; }
    // TVA : en franchise rien n'est reversé ; sinon on retient le taux du produit (prudence tant que le régime n'est pas réglé).
    const vat = tax.vatMode === "FRANCHISE" ? 0 : p.vatRateBps;
    const freight = await freightCents(p.id);
    if (freight == null) warnings.push(`${p.name} : transport CJ inconnu, marge vérifiée sur le seul coût d'achat.`);
    const targets = [
      { variantId: null as string | null, label: p.name, base: p.priceCents, cost: p.costPriceCents },
      ...p.variants
        .filter((v) => item.variantIds.length === 0 || item.variantIds.includes(v.id))
        .map((v) => ({ variantId: v.priceCents != null && v.priceCents !== p.priceCents ? v.id : null, label: `${p.name} — ${v.name}`, base: v.priceCents ?? p.priceCents, cost: v.costPriceCents ?? p.costPriceCents })),
    ];
    const ref = { product: 0, variants: {} as Record<string, number> };
    for (const t of targets) {
      const promo = discounted(t.base, input.type, input.value);
      if (promo <= 0) { errors.push(`${t.label} : la réduction dépasse le prix.`); continue; }
      const reference = await referencePrice(tx, p.id, t.variantId, t.base, input.startsAt, input.id);
      if (t.variantId) ref.variants[t.variantId] = reference;
      else ref.product = Math.min(ref.product || reference, reference);
      if (promo >= reference) errors.push(`${t.label} : ${formatEuros(promo)} n'est pas inférieur au prix le plus bas des 30 derniers jours (${formatEuros(reference)}). Ce serait une fausse réduction.`);
      if (t.cost > 0) {
        const margin = promoMarginCents(promo, vat, t.cost, freight ?? 0);
        if (margin < 0) errors.push(`${t.label} : vente à perte au prix promotionnel ${formatEuros(promo)} (marge estimée ${formatEuros(margin)}, transport CJ et frais de paiement compris).`);
      } else warnings.push(`${t.label} : coût d'achat inconnu, marge non vérifiable.`);
    }
    references.set(p.id, ref);
  }
  return { errors, warnings, references };
}

/** Enregistre une promotion validée (historique et journal d'audit). */
export async function savePromotion(input: PromotionInput, actorId: string) {
  const check = await checkPromotion(input);
  if (check.errors.length) throw new AppError(check.errors.slice(0, 6).join(" "));
  const data = { name: input.name.trim(), description: input.description ?? null, type: input.type, value: input.value, startsAt: input.startsAt, endsAt: input.endsAt, isActive: input.isActive, isFeatured: input.isFeatured ?? false, badgeLabel: input.badgeLabel?.trim() || null };
  const p = await db.$transaction(async (tx) => {
    const p = input.id ? await tx.promotion.update({ where: { id: input.id }, data }) : await tx.promotion.create({ data });
    await tx.promotionProduct.deleteMany({ where: { promotionId: p.id } });
    if (input.items.length)
      await tx.promotionProduct.createMany({
        data: input.items.map((i) => {
          const r = check.references.get(i.productId);
          return { promotionId: p.id, productId: i.productId, variantIds: i.variantIds, referencePriceCents: r?.product || null, variantReferences: r && Object.keys(r.variants).length ? r.variants : undefined };
        }),
        skipDuplicates: true,
      });
    await tx.promotionHistory.create({ data: { promotionId: p.id, action: input.id ? "updated" : "created", snapshot: { ...data, startsAt: data.startsAt.toISOString(), endsAt: data.endsAt?.toISOString() ?? null, items: input.items }, actorId } });
    return p;
  });
  await audit({ actorId, action: "promotion.save", entityType: "Promotion", entityId: p.id, changes: { name: data.name, products: input.items.length, isActive: data.isActive } });
  return { promotion: p, warnings: check.warnings };
}

export async function setPromotionActive(id: string, isActive: boolean, actorId: string) {
  const p = await db.promotion.findUniqueOrThrow({ where: { id }, include: { products: true } });
  if (isActive) {
    // Réactivation : la réduction doit rester réelle et sans perte aujourd'hui.
    const check = await checkPromotion({ ...p, startsAt: p.startsAt > new Date() ? p.startsAt : new Date(), isActive: true, items: p.products.map((x) => ({ productId: x.productId, variantIds: x.variantIds })) });
    if (check.errors.length) throw new AppError(check.errors.slice(0, 4).join(" "));
  }
  await db.promotion.update({ where: { id }, data: { isActive } });
  await db.promotionHistory.create({ data: { promotionId: id, action: isActive ? "activated" : "deactivated", snapshot: { isActive }, actorId } });
  await audit({ actorId, action: isActive ? "promotion.activate" : "promotion.deactivate", entityType: "Promotion", entityId: id });
}

/** Contrôle et prix de référence d'un prix promotionnel saisi sur la fiche produit. */
export async function checkProductSalePrice(tx: Tx, productId: string | null, priceCents: number, salePriceCents: number | null, startsAt: Date | null) {
  if (salePriceCents == null) return { saleReferenceCents: null };
  const reference = productId ? await referencePrice(tx, productId, null, priceCents, startsAt ?? new Date()) : priceCents;
  if (salePriceCents >= reference) throw new AppError(`Prix promotionnel ${formatEuros(salePriceCents)} non inférieur au prix le plus bas des 30 derniers jours (${formatEuros(reference)}) : ce serait une fausse réduction.`);
  return { saleReferenceCents: reference };
}

/** Promotions actives et mises en avant, pour la page d'accueil. */
export async function featuredPromotionIds(now = new Date()) {
  const promos = await db.promotion.findMany({ where: { isActive: true, isFeatured: true, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, select: { products: { select: { productId: true } } } });
  return [...new Set(promos.flatMap((p) => p.products.map((x) => x.productId)))];
}
