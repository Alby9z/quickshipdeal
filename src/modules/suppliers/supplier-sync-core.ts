import "server-only";
import type { AvailabilityStatus, Prisma, Supplier, SupplierProduct } from "@prisma/client";
import { db } from "@/lib/db";
import { availabilityFromStock } from "./stock";
import { updateLinkedProduct } from "./service";

/**
 * Cœur commun des synchronisations fournisseur (CJ, AliExpress, …) : recopie l'état d'un produit
 * du fournisseur (coût d'achat en euros, stock) sur ses références, ses variantes et le produit boutique.
 *
 * Règles identiques pour tous les fournisseurs :
 * - le prix de VENTE n'est jamais modifié : seul le coût est recopié et historisé (PriceHistory) ;
 * - un changement de coût crée une alerte (sauf cas « silencieux » fourni par l'appelant) ;
 * - une référence absente chez le fournisseur passe en DISCONTINUED ;
 * - les données des autres fournisseurs ne sont jamais touchées (filtre supplierId).
 */

/** Ordre de « meilleure » disponibilité, pour résumer les variantes au niveau du produit. */
const RANK: Record<AvailabilityStatus, number> = { IN_STOCK: 4, LOW_STOCK: 3, ON_ORDER: 2, OUT_OF_STOCK: 1, DISCONTINUED: 0 };
export function bestAvailability(list: AvailabilityStatus[]): AvailabilityStatus {
  return list.reduce<AvailabilityStatus>((best, a) => (RANK[a] > RANK[best] ? a : best), "DISCONTINUED");
}

/** État d'une référence chez le fournisseur ; null = référence absente du produit fournisseur. */
export type RefState = { costCents: number | null; stock: number | null } | null;

export type SnapshotInput = {
  /** État fournisseur de chaque référence liée. */
  resolve: (sp: SupplierProduct) => RefState;
  /** Coût du produit annoncé par le fournisseur (sinon : la variante la moins chère). */
  productCostCents: number | null;
  /** Changement de coût à ne pas signaler (ex. effet de change seul). */
  silentIf?: (oldCents: number, newCents: number) => boolean;
};

export async function applySupplierSnapshot(tx: Prisma.TransactionClient, supplier: Supplier, externalProductId: string, input: SnapshotInput) {
  const links = await tx.supplierProduct.findMany({ where: { supplierId: supplier.id, externalProductId, productId: { not: null } } });
  let updated = 0, priceChanges = 0;
  const missing: string[] = [];

  const states = links.map((sp) => {
    const r = input.resolve(sp);
    if (!r) missing.push(sp.externalSku);
    return {
      sp,
      costCents: r ? r.costCents : null,
      stock: r ? r.stock : 0,
      availability: r ? availabilityFromStock(r.stock) : ("DISCONTINUED" as AvailabilityStatus),
    };
  });

  for (const s of states) {
    const changed = s.costCents != null && s.sp.costPriceCents != null && s.costCents !== s.sp.costPriceCents;
    if (changed) priceChanges++;
    await tx.supplierProduct.update({
      where: { id: s.sp.id },
      data: {
        costPriceCents: s.costCents ?? undefined,
        availability: s.availability,
        stockQuantity: s.stock,
        lastSyncedAt: new Date(),
        ...(changed ? { lastPriceChangeAt: new Date() } : {}),
      },
    });
    updated++;
    // Historique du coût de CHAQUE référence fournisseur : un changement de prix chez le fournisseur
    // doit toujours laisser une trace, même si le coût de la variante boutique ne bouge pas.
    if (s.costCents != null && s.costCents !== s.sp.costPriceCents) {
      await tx.priceHistory.create({
        data: {
          productId: s.sp.productId!,
          variantId: s.sp.variantId,
          field: "supplierCostCents",
          oldValueCents: s.sp.costPriceCents,
          newValueCents: s.costCents,
          source: "supplier_sync",
          reason: `Synchro ${supplier.name} · ${s.sp.externalSku}`,
        },
      });
    }
  }

  // Niveau produit : coût = coût annoncé (ou la variante la moins chère), disponibilité = meilleure variante.
  const byProduct = new Map<string, typeof states>();
  for (const s of states) byProduct.set(s.sp.productId!, [...(byProduct.get(s.sp.productId!) ?? []), s]);
  for (const [productId, list] of byProduct) {
    const variantCosts = list.map((s) => s.costCents).filter((c): c is number => c != null);
    const productCost = input.productCostCents ?? (variantCosts.length ? Math.min(...variantCosts) : null);
    const product = await updateLinkedProduct(tx, supplier, productId, { costPriceCents: productCost, availability: bestAvailability(list.map((s) => s.availability)) }, { silentIf: input.silentIf });
    if (!product) continue;
    for (const s of list) if (s.sp.variantId) await applyVariant(tx, supplier, s.sp, s.costCents, s.availability, product);
  }
  return { updated, priceChanges, missing };
}

async function applyVariant(
  tx: Prisma.TransactionClient,
  supplier: Supplier,
  sp: SupplierProduct,
  costCents: number | null,
  availability: AvailabilityStatus,
  product: { id: string; priceCents: number; vatRateBps: number },
) {
  const variant = await tx.productVariant.findUnique({ where: { id: sp.variantId! } });
  if (!variant) return;
  const data: Prisma.ProductVariantUpdateInput = {};
  if (variant.availability !== availability) data.availability = availability;
  if (costCents != null && costCents !== variant.costPriceCents) {
    data.costPriceCents = costCents;
    await tx.priceHistory.create({ data: { productId: product.id, variantId: variant.id, field: "costPriceCents", oldValueCents: variant.costPriceCents, newValueCents: costCents, source: "supplier_sync", reason: `Synchro ${supplier.name}` } });
    // Le prix de vente n'est jamais modifié par la synchronisation : seul le coût est recopié et historisé.
  }
  if (Object.keys(data).length) await tx.productVariant.update({ where: { id: variant.id }, data });
}

/**
 * Produit retiré du catalogue d'un fournisseur : ses références et variantes passent en DISCONTINUED,
 * le produit repasse en brouillon (jamais supprimé). Seules les données de CE fournisseur sont touchées.
 */
export async function markRemovedAtSupplier(supplierId: string, externalProductId: string) {
  const links = await db.supplierProduct.findMany({ where: { supplierId, externalProductId, productId: { not: null } }, select: { id: true, productId: true } });
  await db.supplierProduct.updateMany({ where: { id: { in: links.map((l) => l.id) } }, data: { availability: "DISCONTINUED", lastSyncedAt: new Date() } });
  const ids = [...new Set(links.map((l) => l.productId!))];
  if (!ids.length) return 0;
  await db.productVariant.updateMany({ where: { productId: { in: ids } }, data: { availability: "DISCONTINUED" } });
  const r = await db.product.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { availability: "DISCONTINUED", status: "DRAFT" } });
  return r.count;
}
