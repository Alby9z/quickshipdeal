import "server-only";
import { db } from "@/lib/db";
import { cjRequest } from "@/integrations/cj/client";
import { getCjProduct } from "@/integrations/cj/catalog";
import { applicableVatBps, priceFromMarginRule } from "@/modules/pricing/pricing";
import { getSetting } from "@/modules/settings/service";
import { importCjProduct, uniqueSlug, usdToEurCents } from "./cj-import";
import { CJ_SELECTION, type CjSelectionEntry } from "./cj-selection";
import { frenchVariantLabel, hasForeignPlug } from "./variant-labels";

/**
 * Remplace les noms de variantes CJ (titre anglais complet) par « Couleur / Taille » en français,
 * et retire de la vente les variantes à prise électrique non européenne (US, UK, AU, JP).
 */
export async function relabelVariants(productId: string) {
  const variants = await db.productVariant.findMany({ where: { productId }, select: { id: true, name: true, options: true, availability: true } });
  let changed = 0;
  for (const v of variants) {
    const name = frenchVariantLabel(v.options, v.name);
    const foreignPlug = hasForeignPlug(v.options);
    if (name !== v.name || (foreignPlug && v.availability !== "DISCONTINUED")) {
      await db.productVariant.update({ where: { id: v.id }, data: { name, ...(foreignPlug ? { availability: "DISCONTINUED" as const } : {}) } });
      changed++;
    }
  }
  return changed;
}

/**
 * Import CONTRÔLÉ d'une sélection de produits CJ choisie à la main (cj-selection.ts) :
 * - chaque produit vient réellement de l'API CJ (détail, photos, variantes, stock) ;
 * - il est créé en BROUILLON, dans la sous-catégorie choisie, avec un nom français ;
 * - le prix de vente = coût CJ × coefficient (règle du fournisseur), appliqué une seule fois ;
 * - un produit déjà importé (même pid CJ) est ignoré : aucun doublon ;
 * - un produit dont la marge ne couvre pas le transport CJ estimé vers la France
 *   et les frais Stripe est écarté (aucune marge négative).
 */

const STRIPE_PERCENT_BPS = 150; // 1,5 % (cartes européennes)
const STRIPE_FIXED_CENTS = 25;
const MIN_MARGIN_CENTS = 100; // marge nette minimale visée après transport et frais de paiement

type Freight = { usdCents: number; logisticName: string; minDays: number | null; maxDays: number | null };

/** Transport CJ le moins cher depuis la Chine vers la France pour 1 exemplaire (POST /logistic/freightCalculate). */
export async function cheapestFreightToFrance(vid: string): Promise<Freight | null> {
  const options = await cjRequest<{ logisticName?: string; logisticPrice?: number | string; logisticAging?: string }[]>("/logistic/freightCalculate", {
    method: "POST",
    body: { startCountryCode: "CN", endCountryCode: "FR", products: [{ vid, quantity: 1 }] },
  });
  const parsed = (options ?? [])
    .filter((o) => o.logisticName && o.logisticPrice != null && !Number.isNaN(Number(o.logisticPrice)))
    .map((o) => {
      const [min, max] = String(o.logisticAging ?? "").split("-").map((d) => Number.parseInt(d, 10));
      return { o, min, max: Number.isFinite(max) ? max : min };
    })
    .sort((a, b) => Number(a.o.logisticPrice) - Number(b.o.logisticPrice));
  // Le moins cher parmi les transporteurs annonçant au plus 20 jours ; sinon le moins cher tout court.
  const pick = parsed.find((x) => Number.isFinite(x.max) && x.max! <= 20) ?? parsed[0];
  if (!pick) return null;
  const best = pick.o;
  const [min, max] = [pick.min, pick.max];
  return { usdCents: Math.round(Number(best.logisticPrice) * 100), logisticName: best.logisticName!, minDays: Number.isFinite(min) ? min! : null, maxDays: Number.isFinite(max) ? max! : Number.isFinite(min) ? min! : null };
}

/**
 * Marge nette estimée (centimes) pour 1 article commandé seul :
 * (prix + frais de port payés par le client) HT − coût − transport CJ − frais de paiement.
 */
export function estimatedMarginCents(priceTtcCents: number, vatBps: number, costCents: number, freightCents: number, customerShippingTtcCents = 0) {
  const paid = priceTtcCents + customerShippingTtcCents;
  const net = Math.round((paid * 10_000) / (10_000 + vatBps));
  const stripe = Math.round((paid * STRIPE_PERCENT_BPS) / 10_000) + STRIPE_FIXED_CENTS;
  return net - costCents - freightCents - stripe;
}

/** Frais de port payés par le client pour une commande d'un seul article (tarif France actif le moins cher). */
export function customerShippingCents(rate: { priceCents: number; freeAboveCents: number | null } | null, priceTtcCents: number) {
  if (!rate) return 0;
  return rate.freeAboveCents != null && priceTtcCents >= rate.freeAboveCents ? 0 : rate.priceCents;
}

export type CuratedOutcome =
  | { pid: string; status: "imported"; productId: string; name: string; category: string; priceCents: number; costCents: number; freightCents: number; marginCents: number; variants: number; images: number }
  | { pid: string; status: "skipped"; reason: string }
  | { pid: string; status: "error"; reason: string };

export async function importCuratedEntry(supplierId: string, entry: CjSelectionEntry): Promise<CuratedOutcome> {
  const already = await db.supplierProduct.findFirst({ where: { supplierId, externalProductId: entry.pid, productId: { not: null } }, select: { productId: true } });
  if (already) return { pid: entry.pid, status: "skipped", reason: "déjà importé" };
  const category = await db.category.findUnique({ where: { slug: entry.category }, select: { id: true, parentId: true } });
  if (!category) return { pid: entry.pid, status: "skipped", reason: `sous-catégorie ${entry.category} introuvable` };

  const supplier = await db.supplier.findUniqueOrThrow({ where: { id: supplierId } });
  const [{ usdToEurRate }, tax, shippingRate] = await Promise.all([
    getSetting("cj"),
    getSetting("tax"),
    db.shippingRate.findFirst({ where: { isActive: true, countries: { has: "FR" } }, orderBy: [{ position: "asc" }, { priceCents: "asc" }], select: { priceCents: true, freeAboveCents: true } }),
  ]);
  if (!usdToEurRate) return { pid: entry.pid, status: "skipped", reason: "taux USD → EUR non renseigné" };

  const detail = await getCjProduct(entry.pid);
  if (!detail.images.length) return { pid: entry.pid, status: "skipped", reason: "aucune photo CJ" };
  const firstVid = detail.variants[0]?.vid;
  if (!firstVid) return { pid: entry.pid, status: "skipped", reason: "aucune variante CJ" };
  const inStock = detail.variants.some((v) => (v.inventory ?? 0) > 0);
  if (!inStock) return { pid: entry.pid, status: "skipped", reason: "rupture de stock chez CJ" };

  const freight = await cheapestFreightToFrance(firstVid);
  if (!freight) return { pid: entry.pid, status: "skipped", reason: "aucun transporteur CJ vers la France" };

  // Contrôle de marge sur la variante la plus chère à expédier (prix d'achat le plus élevé).
  const vat = applicableVatBps(tax.defaultVatRateBps, tax.vatMode);
  const rule = { type: supplier.marginRuleType, value: supplier.marginRuleValue };
  const freightCents = usdToEurCents(freight.usdCents, usdToEurRate);
  const worst = detail.variants
    .map((v) => usdToEurCents(v.priceUsdCents ?? detail.priceUsdCents ?? 0, usdToEurRate))
    .map((cost) => ({ cost, price: priceFromMarginRule(cost, rule, vat) ?? 0 }))
    .map((x) => ({ ...x, margin: estimatedMarginCents(x.price, vat, x.cost, freightCents, customerShippingCents(shippingRate, x.price)) }))
    .sort((a, b) => a.margin - b.margin)[0]!;
  if (worst.margin < MIN_MARGIN_CENTS) {
    return { pid: entry.pid, status: "skipped", reason: `marge insuffisante après transport (${(worst.margin / 100).toFixed(2)} €, transport ${(freightCents / 100).toFixed(2)} €)` };
  }

  const r = await importCjProduct(supplierId, entry.pid, undefined, detail);
  await relabelVariants(r.productId);
  const processingMin = supplier.processingDaysMin ?? 1;
  const processingMax = supplier.processingDaysMax ?? 3;
  const product = await db.product.update({
    where: { id: r.productId },
    data: {
      name: entry.name,
      slug: await uniqueSlug(entry.name),
      primaryCategoryId: category.id,
      categories: { deleteMany: {}, create: [{ categoryId: category.id }] },
      ...(freight.minDays != null && freight.maxDays != null ? { leadTimeMinDays: processingMin + freight.minDays, leadTimeMaxDays: processingMax + freight.maxDays } : {}),
    },
    select: { id: true, priceCents: true, costPriceCents: true, _count: { select: { images: true } } },
  });
  return {
    pid: entry.pid, status: "imported", productId: product.id, name: entry.name, category: entry.category,
    priceCents: product.priceCents, costCents: product.costPriceCents ?? 0, freightCents, marginCents: worst.margin, variants: r.variants, images: product._count.images,
  };
}

/** Lot d'import (le débit CJ est d'1 requête/seconde : ~3 requêtes par produit). */
export async function importCuratedBatch(supplierId: string, offset: number, limit: number) {
  const slice = CJ_SELECTION.slice(offset, offset + limit);
  const results: CuratedOutcome[] = [];
  for (const entry of slice) {
    try {
      results.push(await importCuratedEntry(supplierId, entry));
    } catch (e) {
      results.push({ pid: entry.pid, status: "error", reason: (e as Error).message.slice(0, 200) });
    }
  }
  return { offset, limit, total: CJ_SELECTION.length, next: offset + slice.length < CJ_SELECTION.length ? offset + slice.length : null, results };
}
