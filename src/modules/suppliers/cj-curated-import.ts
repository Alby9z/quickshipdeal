import "server-only";
import { db } from "@/lib/db";
import { cjRequest } from "@/integrations/cj/client";
import { getCjProduct, getCjStock, withStock } from "@/integrations/cj/catalog";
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
 * Enregistre le transport CJ calculé sur les fiches fournisseur du produit (montant, méthode, date),
 * pour que le moteur de prix lise une valeur datée plutôt qu'une estimation ancienne.
 * Sans effet sur une base qui n'a pas encore les colonnes (prévisualisation).
 */
export async function recordFreight(productId: string, freightCents: number, method: string) {
  try {
    await db.supplierProduct.updateMany({ where: { productId }, data: { freightCents, freightMethod: method, freightCheckedAt: new Date() } });
  } catch {
    /* colonnes absentes : le journal d'audit reste la source */
  }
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

/** Variante la plus lourde (repli : la première) : c'est elle qui coûte le plus cher à expédier. */
export function heaviestVariant<T extends { vid: string; weightGrams?: number | null }>(variants: T[]): T | undefined {
  return [...variants].sort((a, b) => (b.weightGrams ?? 0) - (a.weightGrams ?? 0))[0];
}

export type CuratedOutcome =
  | { pid: string; status: "imported"; productId: string; name: string; category: string; priceCents: number; costCents: number; freightCents: number; logisticName?: string; marginCents: number; variants: number; images: number }
  | { pid: string; status: "skipped"; reason: string }
  | { pid: string; status: "error"; reason: string };

export async function importCuratedEntry(supplierId: string, entry: CjSelectionEntry): Promise<CuratedOutcome> {
  const already = await db.supplierProduct.findFirst({ where: { supplierId, externalProductId: entry.pid, productId: { not: null } }, select: { productId: true } });
  if (already) return { pid: entry.pid, status: "skipped", reason: "déjà importé" };
  const category = await db.category.findUnique({ where: { slug: entry.category }, select: { id: true, parentId: true } });
  if (!category) return { pid: entry.pid, status: "skipped", reason: `sous-catégorie ${entry.category} introuvable` };

  const supplier = await db.supplier.findUniqueOrThrow({ where: { id: supplierId } });
  const [{ usdToEurRate }, tax] = await Promise.all([getSetting("cj"), getSetting("tax")]);
  if (!usdToEurRate) return { pid: entry.pid, status: "skipped", reason: "taux USD → EUR non renseigné" };

  // Détail sans stock d'abord : le stock n'est lu que si le transport et la marge passent (économise un appel CJ).
  let detail = await getCjProduct(entry.pid, { stock: false });
  if (!detail.images.length) return { pid: entry.pid, status: "skipped", reason: "aucune photo CJ" };
  const heaviest = heaviestVariant(detail.variants);
  const firstVid = heaviest?.vid;
  if (!firstVid) return { pid: entry.pid, status: "skipped", reason: "aucune variante CJ" };

  // Pré-contrôle sans appel CJ : un transport de Chine coûte au moins ~3 € + 0,6 c€/g. Si même ce plancher
  // rend la vente déficitaire, inutile de demander le tarif exact.
  {
    const [{ usdToEurRate: rate }, t] = await Promise.all([getSetting("cj"), getSetting("tax")]);
    if (rate) {
      const floor = 300 + Math.round((heaviest?.weightGrams ?? detail.weightGrams ?? 0) * 0.6);
      const v = applicableVatBps(t.defaultVatRateBps, t.vatMode);
      const ruleFloor = { type: supplier.marginRuleType, value: supplier.marginRuleValue };
      const best = Math.max(...detail.variants.map((x) => {
        const cost = usdToEurCents(x.priceUsdCents ?? detail.priceUsdCents ?? 0, rate);
        return estimatedMarginCents(priceFromMarginRule(cost, ruleFloor, v) ?? 0, v, cost, floor);
      }));
      if (best < MIN_MARGIN_CENTS) return { pid: entry.pid, status: "skipped", reason: `marge insuffisante après transport (estimation, ${(best / 100).toFixed(2)} €)` };
    }
  }
  const freight = await cheapestFreightToFrance(firstVid);
  if (!freight) return { pid: entry.pid, status: "skipped", reason: "aucun transporteur CJ vers la France" };

  // Contrôle de marge sur la variante la moins rentable, transport de la variante la plus lourde,
  // SANS compter les frais de port payés par le client : un panier dès 49 € est livré gratuitement,
  // donc chaque article doit couvrir seul son transport CJ (aucune vente à perte).
  const vat = applicableVatBps(tax.defaultVatRateBps, tax.vatMode);
  const rule = { type: supplier.marginRuleType, value: supplier.marginRuleValue };
  const freightCents = usdToEurCents(freight.usdCents, usdToEurRate);
  const worst = detail.variants
    .map((v) => usdToEurCents(v.priceUsdCents ?? detail.priceUsdCents ?? 0, usdToEurRate))
    .map((cost) => ({ cost, price: priceFromMarginRule(cost, rule, vat) ?? 0 }))
    .map((x) => ({ ...x, margin: estimatedMarginCents(x.price, vat, x.cost, freightCents) }))
    .sort((a, b) => a.margin - b.margin)[0]!;
  if (worst.margin < MIN_MARGIN_CENTS) {
    return { pid: entry.pid, status: "skipped", reason: `marge insuffisante après transport (${(worst.margin / 100).toFixed(2)} €, transport ${(freightCents / 100).toFixed(2)} €)` };
  }

  detail = withStock(detail, await getCjStock(detail.pid));
  const inStock = detail.variants.some((v) => (v.inventory ?? 0) > 0);
  if (!inStock) return { pid: entry.pid, status: "skipped", reason: "rupture de stock chez CJ" };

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
  await recordFreight(product.id, freightCents, freight.logisticName);
  return {
    pid: entry.pid, status: "imported", productId: product.id, name: entry.name, category: entry.category,
    priceCents: product.priceCents, costCents: product.costPriceCents ?? 0, freightCents, logisticName: freight.logisticName, marginCents: worst.margin, variants: r.variants, images: product._count.images,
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

export type MarginCheck =
  | { productId: string; name: string; status: "ok"; worstMarginCents: number; freightCents: number; logisticName?: string; sellable: number }
  | { productId: string; name: string; status: "blocked"; reason: string; worstMarginCents?: number; freightCents?: number; logisticName?: string };

/**
 * Recontrôle d'un produit CJ déjà importé, avec les données CJ du moment :
 * prix d'achat actuel de chaque variante, stock, transport vers la France (variante la plus lourde)
 * et prix de vente réellement affiché en boutique. La livraison offerte (panier ≥ seuil) est supposée :
 * le produit est « bloqué » si une variante vendable rapporte moins de MIN_MARGIN_CENTS.
 */
export async function recheckCjProduct(productId: string): Promise<MarginCheck> {
  const p = await db.product.findUniqueOrThrow({
    where: { id: productId },
    select: {
      id: true, name: true, priceCents: true, supplierReference: true,
      variants: { select: { id: true, priceCents: true, availability: true, isActive: true } },
      supplierProducts: { select: { externalId: true, variantId: true } },
    },
  });
  if (!p.supplierReference) return { productId, name: p.name, status: "blocked", reason: "référence CJ absente" };
  const [{ usdToEurRate }, tax] = await Promise.all([getSetting("cj"), getSetting("tax")]);
  if (!usdToEurRate) return { productId, name: p.name, status: "blocked", reason: "taux USD → EUR non renseigné" };
  const vat = applicableVatBps(tax.defaultVatRateBps, tax.vatMode);

  const detail = await getCjProduct(p.supplierReference);
  const heaviest = heaviestVariant(detail.variants);
  if (!heaviest) return { productId, name: p.name, status: "blocked", reason: "aucune variante CJ" };
  const freight = await cheapestFreightToFrance(heaviest.vid);
  if (!freight) return { productId, name: p.name, status: "blocked", reason: "aucun transporteur CJ vers la France" };
  const freightCents = usdToEurCents(freight.usdCents, usdToEurRate);
  const logisticName = freight.logisticName;
  await recordFreight(productId, freightCents, logisticName);

  const variantByVid = new Map(p.supplierProducts.filter((sp) => sp.externalId).map((sp) => [sp.externalId!, sp.variantId]));
  const shopVariant = new Map(p.variants.map((v) => [v.id, v]));
  const lines = detail.variants
    .map((cj) => {
      const vId = variantByVid.get(cj.vid) ?? null;
      const v = vId ? shopVariant.get(vId) : null;
      if (p.variants.length > 0 && !v) return null; // variante CJ non proposée en boutique
      // Variante désactivée : non vendable en boutique (panier et fiche ne la proposent pas), donc hors contrôle de marge.
      if (v && !v.isActive) return null;
      if (v && (v.availability === "DISCONTINUED" || v.availability === "OUT_OF_STOCK")) return null;
      if ((cj.inventory ?? 0) <= 0) return null;
      const cost = usdToEurCents(cj.priceUsdCents ?? detail.priceUsdCents ?? 0, usdToEurRate);
      const price = v?.priceCents ?? p.priceCents;
      return { margin: estimatedMarginCents(price, vat, cost, freightCents) };
    })
    .filter((x): x is { margin: number } => x !== null);
  if (!lines.length) return { productId, name: p.name, status: "blocked", reason: "aucune variante vendable en stock chez CJ", freightCents, logisticName };
  const worst = Math.min(...lines.map((l) => l.margin));
  if (worst < MIN_MARGIN_CENTS)
    return { productId, name: p.name, status: "blocked", reason: `marge insuffisante avec livraison offerte (${(worst / 100).toFixed(2)} €, transport CJ ${(freightCents / 100).toFixed(2)} €)`, worstMarginCents: worst, freightCents, logisticName };
  return { productId, name: p.name, status: "ok", worstMarginCents: worst, freightCents, logisticName, sellable: lines.length };
}

/**
 * Recontrôle planifié : quelques produits CJ publiés, les moins récemment contrôlés d'abord.
 * Un produit qui ne couvre plus son transport CJ (livraison offerte supposée) ou n'a plus de variante
 * vendable est SIGNALÉ (journal + notification) : jamais dépublié automatiquement, l'exploitant décide.
 * Lecture seule chez CJ.
 */
export async function recheckPublishedBatch(supplierId: string, budgetMs: number, flag: (id: string, reason: string) => Promise<unknown>) {
  const started = Date.now();
  const since = new Date(Date.now() - 24 * 3600_000);
  const recent = await db.auditLog.findMany({ where: { action: "supplier.cj_margin_check", entityId: supplierId, createdAt: { gt: since } }, select: { changes: true } });
  const done = new Set(recent.map((r) => (r.changes as { productId?: string } | null)?.productId).filter((x): x is string => Boolean(x)));
  const todo = await db.product.findMany({ where: { supplierId, status: "PUBLISHED", deletedAt: null, id: { notIn: [...done] } }, select: { id: true }, orderBy: { updatedAt: "asc" }, take: 60 });
  let checked = 0;
  let flagged = 0;
  for (const p of todo) {
    if (Date.now() - started > budgetMs) break;
    let r: MarginCheck;
    try {
      r = await recheckCjProduct(p.id);
    } catch {
      continue;
    }
    checked++;
    const off = r.status === "blocked";
    if (off) {
      await flag(p.id, r.status === "blocked" ? r.reason : "contrôle en échec");
      flagged++;
    }
    await db.auditLog.create({ data: { action: "supplier.cj_margin_check", entityType: "Supplier", entityId: supplierId, changes: { ...r, wasPublished: true, unpublished: false, flagged: off, scheduled: true } } });
  }
  return { checked, flagged };
}
