import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { getSetting } from "@/modules/settings/service";
import { breakdown, proposePrice, reliability, type PriceBreakdown, type Reliability, type RevisionParams } from "./revision";
import type { MasterRow } from "./master-export";

/**
 * Moteur de révision des prix, lu en base uniquement (aucun appel CJ) et en UNE lecture cohérente
 * (transaction en lecture répétable) : inventaire, lignes produit et lignes variante viennent du même instantané.
 *
 * Sources :
 * - coût CJ : coût d'achat du produit / de chaque variante, recopié par la synchronisation horaire (date contrôlée) ;
 * - transport CJ vers la France : dernier calcul CJ connu (fiche fournisseur, sinon journal d'import / de recontrôle) ;
 * - frais de paiement : Stripe estimé (1,5 % + 0,25 €).
 *
 * Variantes : une variante sans prix propre suit le prix du produit ; ce prix est alors calculé sur le coût
 * de la variante la plus chère, pour qu'aucune option ne soit vendue à perte. Une variante à prix propre
 * reçoit sa propre proposition.
 */

export type Scenario = { vatBps: number; proposedPriceCents: number | null; current: PriceBreakdown | null; proposed: PriceBreakdown | null };

export type EngineLine = {
  productId: string;
  variantId: string | null;
  name: string;
  category: string | null;
  productStatus: string;
  sku: string | null;
  cjProductId: string | null;
  cjVariantId: string | null;
  stock: number | null;
  availability: string | null;
  syncedAt: Date | null;
  freightCents: number | null;
  freightMethod: string | null;
  freightAt: Date | null;
  inheritsPrice: boolean;
  costCents: number | null;
  currentPriceCents: number;
  /** Valeur brute du prix de la variante (null = suit le produit), pour un retour arrière exact. */
  rawVariantPriceCents: number | null;
  main: Scenario;
  alt: Scenario | null;
  reliability: Reliability;
  issues: string[];
};

export type Duplicate = { kind: "nom" | "pid_cj" | "vid_cj"; key: string; productIds: string[] };

export type Inventory = {
  generatedAt: string;
  total: number;
  published: number;
  draft: number;
  archived: number;
  deleted: number;
  visibleInShop: number;
  cjLinked: number;
  manual: number;
  withVariants: number;
  variants: number;
  noSupplierRef: number;
  noReliableCost: number;
  outOfStock: number;
  withoutImage: number;
  withoutCategory: number;
  duplicates: Duplicate[];
};

const normName = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const latest = (dates: (Date | null | undefined)[]) => dates.filter((d): d is Date => !!d).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

/** Transport CJ journalisé (import, recontrôle), par produit : dernière valeur connue avec sa date. */
async function freightLogs(tx: Prisma.TransactionClient) {
  const logs = await tx.auditLog.findMany({
    where: { action: { in: ["supplier.cj_curated_item", "supplier.cj_discovery_item", "supplier.cj_margin_check", "price.freight_estimate"] } },
    orderBy: { createdAt: "asc" },
    select: { changes: true, createdAt: true },
  });
  const map = new Map<string, { cents: number; at: Date; method: string | null }>();
  for (const l of logs) {
    const c = l.changes as { productId?: string; freightCents?: number; logisticName?: string } | null;
    if (c?.productId && typeof c.freightCents === "number") map.set(c.productId, { cents: c.freightCents, at: l.createdAt, method: c.logisticName ?? null });
  }
  return map;
}

const productSelect = {
  id: true, name: true, sku: true, status: true, deletedAt: true, publishedAt: true, priceCents: true, costPriceCents: true, availability: true,
  supplierId: true, supplierReference: true,
  primaryCategory: { select: { name: true } },
  _count: { select: { images: true } },
  variants: { where: { isActive: true }, orderBy: { position: "asc" }, select: { id: true, name: true, sku: true, priceCents: true, costPriceCents: true, availability: true } },
  supplierProducts: { select: { id: true, variantId: true, externalId: true, externalProductId: true, costPriceCents: true, stockQuantity: true, availability: true, lastSyncedAt: true } },
} satisfies Prisma.ProductSelect;
type FreightCols = { freightCents: number | null; freightMethod: string | null; freightCheckedAt: Date | null };
type BaseRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;
type ProductRow = Omit<BaseRow, "supplierProducts"> & { supplierProducts: (BaseRow["supplierProducts"][number] & FreightCols)[] };

/**
 * Transport enregistré sur les fiches fournisseur. Lu à part : une base qui n'a pas encore reçu la migration
 * (déploiement de prévisualisation sur la base de production) n'a pas ces colonnes, et le journal sert alors seul.
 */
async function linkFreight(): Promise<Map<string, FreightCols>> {
  try {
    const rows = await db.supplierProduct.findMany({ where: { freightCents: { not: null } }, select: { id: true, freightCents: true, freightMethod: true, freightCheckedAt: true } });
    return new Map(rows.map((r) => [r.id, r]));
  } catch {
    return new Map();
  }
}

function scenario(vatBps: number, base: RevisionParams, cost: number | null, freight: number | null, current: number, proposedOverride?: number | null): Scenario {
  const params = { ...base, vatBps };
  const proposedPriceCents = proposedOverride !== undefined ? proposedOverride : proposePrice(cost, freight, params);
  const ok = cost != null && cost > 0 && freight != null;
  return {
    vatBps,
    proposedPriceCents,
    current: ok ? breakdown(current, cost!, freight!, params) : null,
    proposed: ok && proposedPriceCents != null ? breakdown(proposedPriceCents, cost!, freight!, params) : null,
  };
}

/** Lignes du moteur pour un produit : la ligne produit puis une ligne par variante active. */
export function engineLinesFor(p: ProductRow, freightLog: { cents: number; at: Date; method: string | null } | null, params: RevisionParams, altVatBps: number | null, now: Date): EngineLine[] {
  const links = p.supplierProducts;
  const linkOf = (variantId: string | null) => links.find((l) => l.variantId === variantId) ?? null;
  const fromLinks = links.filter((l) => l.freightCents != null).sort((a, b) => (b.freightCheckedAt?.getTime() ?? 0) - (a.freightCheckedAt?.getTime() ?? 0));
  // Transport : calcul CJ le plus récent (fiche fournisseur) ou, à défaut, journal d'import / de recontrôle.
  const linkFreight = fromLinks[0] ? { cents: Math.max(...fromLinks.map((l) => l.freightCents!)), at: fromLinks[0].freightCheckedAt, method: fromLinks[0].freightMethod } : null;
  const fr = linkFreight && (!freightLog || (linkFreight.at?.getTime() ?? 0) >= freightLog.at.getTime()) ? linkFreight : freightLog;
  const freightCents = fr?.cents ?? null;
  const noSupplierRef = links.length === 0 && !p.supplierReference;
  const productSynced = latest(links.map((l) => l.lastSyncedAt));
  const pid = p.supplierReference ?? links.find((l) => l.externalProductId)?.externalProductId ?? null;
  const productCost = p.costPriceCents > 0 ? p.costPriceCents : null;
  const common = { productId: p.id, category: p.primaryCategory?.name ?? null, productStatus: p.deletedAt ? "SUPPRIMÉ" : p.status, cjProductId: pid, freightCents, freightMethod: fr?.method ?? null, freightAt: fr?.at ?? null };

  const variants = p.variants.map((v) => {
    const link = linkOf(v.id);
    const cost = v.costPriceCents && v.costPriceCents > 0 ? v.costPriceCents : productCost;
    const own = v.priceCents != null && v.priceCents !== p.priceCents;
    return { v, link, cost, own, costMissing: !(v.costPriceCents && v.costPriceCents > 0) };
  });
  const inheriting = variants.filter((x) => !x.own);
  // Prix du produit : coût de la variante la plus chère parmi celles qui suivent ce prix (prudence).
  const inheritingCosts = inheriting.map((x) => x.cost).filter((c): c is number => c != null);
  const productBasisCost = p.variants.length ? (inheritingCosts.length ? Math.max(...inheritingCosts) : productCost) : productCost;

  const productRel = reliability({ costCents: productBasisCost, freightCents, costSyncedAt: productSynced, freightAt: fr?.at ?? null, noSupplierRef, variantCostMissing: inheriting.some((x) => x.costMissing), unavailable: p.availability === "OUT_OF_STOCK" || p.availability === "DISCONTINUED" }, now);
  const productMain = scenario(params.vatBps, params, productBasisCost, freightCents, p.priceCents, productRel.level === "a_verifier" ? null : undefined);
  const productAlt = altVatBps == null ? null : scenario(altVatBps, params, productBasisCost, freightCents, p.priceCents, productRel.level === "a_verifier" ? null : undefined);
  const productStock = p.variants.length ? null : (linkOf(null) ?? links[0])?.stockQuantity ?? null;
  const productLine: EngineLine = {
    ...common, variantId: null, name: p.name, sku: p.sku, cjVariantId: p.variants.length ? null : (linkOf(null) ?? links[0])?.externalId ?? null,
    stock: productStock, availability: p.availability, syncedAt: productSynced, inheritsPrice: false, costCents: productBasisCost, currentPriceCents: p.priceCents, rawVariantPriceCents: null,
    main: productMain, alt: productAlt, reliability: productRel.level, issues: productRel.issues,
  };

  const variantLines: EngineLine[] = variants.map(({ v, link, cost, own, costMissing }) => {
    const current = v.priceCents ?? p.priceCents;
    const rel = reliability({ costCents: cost, freightCents, costSyncedAt: link?.lastSyncedAt ?? productSynced, freightAt: fr?.at ?? null, noSupplierRef, variantCostMissing: costMissing, unavailable: v.availability === "OUT_OF_STOCK" || v.availability === "DISCONTINUED" }, now);
    if (!link && !noSupplierRef) rel.issues.push("Variante non rattachée à une variante CJ");
    // Variante qui suit le produit : même prix proposé que le produit (sa marge est calculée sur son propre coût).
    const blocked = rel.level === "a_verifier";
    const main = scenario(params.vatBps, params, cost, freightCents, current, blocked ? null : own ? undefined : productMain.proposedPriceCents);
    const alt = altVatBps == null ? null : scenario(altVatBps, params, cost, freightCents, current, blocked ? null : own ? undefined : productAlt!.proposedPriceCents);
    return {
      ...common, variantId: v.id, name: `${p.name} — ${v.name}`, sku: v.sku, cjVariantId: link?.externalId ?? null, stock: link?.stockQuantity ?? null, availability: v.availability,
      syncedAt: link?.lastSyncedAt ?? null, inheritsPrice: !own, costCents: cost, currentPriceCents: current, rawVariantPriceCents: v.priceCents,
      main, alt, reliability: rel.level, issues: rel.issues,
    };
  });
  // Une variante « à vérifier » rend le prix commun incertain : le produit l'est aussi.
  if (variantLines.some((l) => l.inheritsPrice && l.reliability === "a_verifier") && productLine.reliability !== "a_verifier") {
    productLine.reliability = "moyenne";
    productLine.issues.push("Une variante au même prix est à vérifier");
  }
  return [productLine, ...variantLines];
}

function inventoryOf(all: ProductRow[], lines: EngineLine[], now: Date): Inventory {
  const live = all.filter((p) => !p.deletedAt);
  const dup = (kind: Duplicate["kind"], entries: [string, string][]) => {
    const m = new Map<string, Set<string>>();
    for (const [k, id] of entries) if (k) m.set(k, (m.get(k) ?? new Set()).add(id));
    return [...m].filter(([, ids]) => ids.size > 1).map(([key, ids]) => ({ kind, key, productIds: [...ids] }));
  };
  const productLines = new Map(lines.filter((l) => !l.variantId).map((l) => [l.productId, l]));
  return {
    generatedAt: now.toISOString(),
    total: all.length,
    published: live.filter((p) => p.status === "PUBLISHED").length,
    draft: live.filter((p) => p.status === "DRAFT").length,
    archived: live.filter((p) => p.status === "ARCHIVED").length,
    deleted: all.length - live.length,
    visibleInShop: live.filter((p) => p.status === "PUBLISHED" && (!p.publishedAt || p.publishedAt <= now)).length,
    cjLinked: live.filter((p) => p.supplierProducts.length > 0 || p.supplierReference).length,
    manual: live.filter((p) => !p.supplierId && p.supplierProducts.length === 0 && !p.supplierReference).length,
    withVariants: live.filter((p) => p.variants.length > 0).length,
    variants: live.reduce((a, p) => a + p.variants.length, 0),
    noSupplierRef: live.filter((p) => p.supplierProducts.length === 0 && !p.supplierReference).length,
    noReliableCost: live.filter((p) => productLines.get(p.id)?.reliability === "a_verifier").length,
    outOfStock: live.filter((p) => p.availability === "OUT_OF_STOCK" || p.availability === "DISCONTINUED").length,
    withoutImage: live.filter((p) => p._count.images === 0).length,
    withoutCategory: live.filter((p) => !p.primaryCategory).length,
    duplicates: [
      ...dup("nom", live.map((p) => [normName(p.name), p.id])),
      ...dup("pid_cj", live.map((p) => [p.supplierReference ?? p.supplierProducts.find((l) => l.externalProductId)?.externalProductId ?? "", p.id])),
      ...dup("vid_cj", live.flatMap((p) => p.supplierProducts.filter((l) => l.externalId).map((l) => [l.externalId!, p.id] as [string, string]))),
    ],
  };
}

export type EngineResult = { lines: EngineLine[]; inventory: Inventory; freeShipping: { priceCents: number; freeAboveCents: number | null } | null };

/**
 * Une seule lecture cohérente de la base : tous les produits (supprimés compris, pour l'inventaire),
 * lignes de prix pour les statuts demandés.
 */
export async function runPricingEngine(params: RevisionParams & { altVatBps?: number | null }, opts: { statuses?: ("PUBLISHED" | "DRAFT" | "ARCHIVED")[]; now?: Date } = {}): Promise<EngineResult> {
  const now = opts.now ?? new Date();
  const statuses = opts.statuses ?? ["PUBLISHED", "DRAFT"];
  const freightCols = await linkFreight();
  const { raw, logs, rate } = await db.$transaction(
    async (tx) => ({
      raw: await tx.product.findMany({ orderBy: [{ name: "asc" }, { id: "asc" }], select: productSelect }),
      logs: await freightLogs(tx),
      rate: await tx.shippingRate.findFirst({ where: { isActive: true, countries: { has: "FR" }, freeAboveCents: { not: null } }, orderBy: { freeAboveCents: "asc" }, select: { priceCents: true, freeAboveCents: true } }),
    }),
    { isolationLevel: "RepeatableRead", timeout: 60_000 },
  );
  const none: FreightCols = { freightCents: null, freightMethod: null, freightCheckedAt: null };
  const all: ProductRow[] = raw.map((p) => ({ ...p, supplierProducts: p.supplierProducts.map((l) => ({ ...l, ...(freightCols.get(l.id) ?? none) })) }));
  const lines = all.filter((p) => !p.deletedAt && statuses.includes(p.status)).flatMap((p) => engineLinesFor(p, logs.get(p.id) ?? null, params, params.altVatBps ?? null, now));
  return { lines, inventory: inventoryOf(all, lines, now), freeShipping: rate };
}

/** Enregistre une version de la proposition (brouillon) avec son inventaire. Aucun prix n'est modifié. */
export async function createRevision(params: RevisionParams & { note?: string; altVatBps?: number | null; includeDrafts?: boolean }, actorId?: string) {
  const altVatBps = params.altVatBps === undefined ? (params.vatBps === 0 ? 2000 : 0) : params.altVatBps;
  const { lines, inventory } = await runPricingEngine({ ...params, altVatBps }, { statuses: params.includeDrafts === false ? ["PUBLISHED"] : ["PUBLISHED", "DRAFT"] });
  const data: Prisma.PriceRevisionLineCreateManyRevisionInput[] = lines.map((l) => ({
    productId: l.productId, variantId: l.variantId, name: l.name, category: l.category, productStatus: l.productStatus, sku: l.sku, cjProductId: l.cjProductId, cjVariantId: l.cjVariantId,
    stock: l.stock, availability: l.availability, syncedAt: l.syncedAt, freightMethod: l.freightMethod, freightCheckedAt: l.freightAt, inheritsPrice: l.inheritsPrice,
    costCents: l.costCents, freightCents: l.freightCents, feeCents: l.main.proposed?.feeCents ?? null, fullCostCents: l.main.proposed?.fullCostCents ?? null,
    currentPriceCents: l.currentPriceCents, currentVariantPriceCents: l.rawVariantPriceCents,
    proposedPriceCents: l.main.proposedPriceCents, computedPriceCents: l.main.proposedPriceCents,
    netMarginCents: l.main.proposed?.netMarginCents ?? null, currentMarginCents: l.main.current?.netMarginCents ?? null,
    altProposedPriceCents: l.alt?.proposedPriceCents ?? null, altMarginCents: l.alt?.proposed?.netMarginCents ?? null,
    reliability: l.reliability, issues: l.issues,
    // Présélection : publiés, données suffisantes. Les brouillons et lignes « à vérifier » restent à choisir.
    selected: l.reliability !== "a_verifier" && l.main.proposedPriceCents != null && l.productStatus === "PUBLISHED",
  }));
  const revision = await db.priceRevision.create({
    data: { markupBps: params.markupBps, vatBps: params.vatBps, altVatBps, extraCents: params.extraCents ?? 0, note: params.note, createdById: actorId, inventory: inventory as unknown as Prisma.InputJsonValue, lines: { createMany: { data } } },
  });
  await audit({ actorId, action: "price.revision_create", entityType: "PriceRevision", entityId: revision.id, changes: { markupBps: params.markupBps, vatBps: params.vatBps, altVatBps, products: inventory.published + inventory.draft, lines: data.length } });
  return { revision, products: lines.filter((l) => !l.variantId).length, lines: data.length, inventory };
}

async function draft(revisionId: string) {
  const r = await db.priceRevision.findUniqueOrThrow({ where: { id: revisionId } });
  if (r.status !== "draft") throw new AppError("Cette proposition n'est plus modifiable.");
  return r;
}

/** Sélection ligne à ligne. Une ligne « à vérifier » ou sans prix n'est jamais sélectionnable. */
export async function setLineSelection(revisionId: string, lineIds: string[], selected: boolean) {
  await draft(revisionId);
  return db.priceRevisionLine.updateMany({ where: { revisionId, id: { in: lineIds }, ...(selected ? { reliability: { not: "a_verifier" }, proposedPriceCents: { not: null } } : {}) }, data: { selected } });
}

/** Sélection d'une catégorie entière (lignes éligibles seulement). */
export async function setCategorySelection(revisionId: string, category: string, selected: boolean) {
  await draft(revisionId);
  return db.priceRevisionLine.updateMany({ where: { revisionId, category: category || null, ...(selected ? { reliability: { not: "a_verifier" }, proposedPriceCents: { not: null } } : {}) }, data: { selected } });
}

/**
 * Modification manuelle d'une proposition. Refusée si elle fait vendre une option à perte
 * (transport CJ et frais compris, livraison offerte). Le prix calculé reste conservé.
 */
export async function editLinePrice(revisionId: string, lineId: string, priceCents: number, actorId: string) {
  const r = await draft(revisionId);
  if (!Number.isInteger(priceCents) || priceCents <= 0) throw new AppError("Prix invalide.");
  const line = await db.priceRevisionLine.findFirstOrThrow({ where: { id: lineId, revisionId } });
  if (line.reliability === "a_verifier" || line.costCents == null || line.freightCents == null) throw new AppError("Données insuffisantes : ce produit est à vérifier avant toute tarification.");
  if (line.inheritsPrice) throw new AppError("Cette variante suit le prix du produit : modifiez la ligne du produit.");
  // Le prix d'un produit s'applique aussi à ses variantes sans prix propre : toutes doivent rester rentables.
  const family = line.variantId ? [line] : await db.priceRevisionLine.findMany({ where: { revisionId, productId: line.productId, OR: [{ id: line.id }, { inheritsPrice: true }] } });
  const params = { vatBps: r.vatBps, extraCents: r.extraCents };
  for (const l of family) {
    if (l.costCents == null || l.freightCents == null) continue;
    const b = breakdown(priceCents, l.costCents, l.freightCents, params);
    if (b.netMarginCents < 0) throw new AppError(`${l.name} : vente à perte à ce prix (marge ${(b.netMarginCents / 100).toFixed(2).replace(".", ",")} €).`);
  }
  await db.$transaction(
    family.map((l) => {
      const b = l.costCents != null && l.freightCents != null ? breakdown(priceCents, l.costCents, l.freightCents, params) : null;
      return db.priceRevisionLine.update({ where: { id: l.id }, data: { proposedPriceCents: priceCents, netMarginCents: b?.netMarginCents ?? null, feeCents: b?.feeCents ?? null, fullCostCents: b?.fullCostCents ?? null, editedAt: new Date(), editedById: actorId } });
    }),
  );
  await audit({ actorId, action: "price.revision_edit", entityType: "PriceRevision", entityId: revisionId, changes: { lineId, from: line.proposedPriceCents, to: priceCents, computed: line.computedPriceCents } });
  return { updated: family.length };
}

/** Prévisualisation : ce qui changera réellement si la sélection est appliquée. */
export async function previewRevision(revisionId: string) {
  const lines = await db.priceRevisionLine.findMany({ where: { revisionId, selected: true, proposedPriceCents: { not: null }, reliability: { not: "a_verifier" }, inheritsPrice: false }, orderBy: { name: "asc" } });
  const changes = lines.filter((l) => l.proposedPriceCents !== l.currentPriceCents);
  const up = changes.filter((l) => l.proposedPriceCents! > l.currentPriceCents).length;
  return { changes, up, down: changes.length - up, unchanged: lines.length - changes.length, loss: changes.filter((l) => l.netMarginCents != null && l.netMarginCents < 0).length };
}

/**
 * Applique les lignes sélectionnées d'une proposition validée par l'exploitant.
 * Conditions : régime de TVA réglé et identique à celui du calcul, prix inchangé depuis la génération.
 */
export async function applyRevision(revisionId: string, actorId: string) {
  const r = await db.priceRevision.findUniqueOrThrow({ where: { id: revisionId }, include: { lines: { where: { selected: true, proposedPriceCents: { not: null }, reliability: { not: "a_verifier" }, inheritsPrice: false } } } });
  if (r.status !== "draft") throw new AppError("Cette proposition a déjà été appliquée ou annulée.");
  const tax = await getSetting("tax");
  const vat = tax.vatMode === "STANDARD" ? tax.defaultVatRateBps : tax.vatMode === "FRANCHISE" ? 0 : null;
  if (vat == null) throw new AppError("Régime de TVA non réglé : choisissez-le dans Paramètres → Fiscalité avant d'appliquer de nouveaux prix.");
  if (vat !== r.vatBps) throw new AppError(`Cette proposition a été calculée avec une TVA de ${r.vatBps / 100} %, différente du régime actuel (${vat / 100} %). Générez une nouvelle proposition.`);

  const productLines = r.lines.filter((l) => !l.variantId);
  let applied = 0;
  const skipped: string[] = [];
  const reason = `Révision des prix ${r.id}`;

  await db.$transaction(async (tx) => {
    for (const l of productLines) {
      const p = await tx.product.findUnique({ where: { id: l.productId }, select: { priceCents: true, salePriceCents: true } });
      if (!p || p.priceCents !== l.currentPriceCents) { skipped.push(`${l.name} (prix modifié depuis la proposition)`); continue; }
      const next = l.proposedPriceCents!;
      if (next === p.priceCents) continue;
      // Les variantes qui suivent le prix du produit gardent ce lien : on fige leur ancien prix seulement
      // si elles n'étaient pas dans la proposition (aucune n'est laissée à un prix non contrôlé).
      // Un prix promo devenu supérieur ou égal au nouveau prix n'est plus une réduction : on le retire.
      const dropSale = p.salePriceCents != null && p.salePriceCents >= next;
      await tx.product.update({ where: { id: l.productId }, data: { priceCents: next, ...(dropSale ? { salePriceCents: null, saleStartsAt: null, saleEndsAt: null } : {}) } });
      await tx.priceHistory.create({ data: { productId: l.productId, field: "priceCents", oldValueCents: p.priceCents, newValueCents: next, source: "price_revision", changedById: actorId, reason } });
      if (dropSale) await tx.priceHistory.create({ data: { productId: l.productId, field: "salePriceCents", oldValueCents: p.salePriceCents, newValueCents: null, source: "price_revision", changedById: actorId, reason } });
      await tx.priceRevisionLine.update({ where: { id: l.id }, data: { appliedAt: new Date() } });
      await tx.priceRevisionLine.updateMany({ where: { revisionId: r.id, productId: l.productId, inheritsPrice: true }, data: { appliedAt: new Date() } });
      applied++;
    }
    for (const l of r.lines.filter((x) => x.variantId)) {
      const v = await tx.productVariant.findUnique({ where: { id: l.variantId! }, select: { priceCents: true, product: { select: { priceCents: true } } } });
      if (!v || v.priceCents !== l.currentVariantPriceCents) { skipped.push(`${l.name} (prix modifié depuis la proposition)`); continue; }
      // Prix propre identique au (nouveau) prix du produit : la variante suit le produit (null).
      const next = v.product.priceCents === l.proposedPriceCents ? null : l.proposedPriceCents!;
      if (next === v.priceCents) continue;
      await tx.productVariant.update({ where: { id: l.variantId! }, data: { priceCents: next } });
      await tx.priceHistory.create({ data: { productId: l.productId, variantId: l.variantId, field: "priceCents", oldValueCents: l.currentPriceCents, newValueCents: l.proposedPriceCents, source: "price_revision", changedById: actorId, reason } });
      await tx.priceRevisionLine.update({ where: { id: l.id }, data: { appliedAt: new Date() } });
      applied++;
    }
    await tx.priceRevision.update({ where: { id: r.id }, data: { status: "applied", appliedAt: new Date(), appliedById: actorId } });
  }, { timeout: 120_000 });

  await audit({ actorId, action: "price.revision_apply", entityType: "PriceRevision", entityId: r.id, changes: { applied, skipped: skipped.length } });
  return { applied, skipped };
}

/** Retour arrière : remet l'ancien prix sur chaque ligne appliquée dont le prix n'a pas changé depuis. */
export async function rollbackRevision(revisionId: string, actorId: string) {
  const r = await db.priceRevision.findUniqueOrThrow({ where: { id: revisionId }, include: { lines: { where: { appliedAt: { not: null }, inheritsPrice: false } } } });
  if (r.status !== "applied") throw new AppError("Seule une proposition appliquée peut être annulée.");
  let restored = 0;
  const skipped: string[] = [];
  const reason = `Retour arrière de la révision ${r.id}`;
  await db.$transaction(async (tx) => {
    for (const l of r.lines) {
      if (!l.variantId) {
        const p = await tx.product.findUnique({ where: { id: l.productId }, select: { priceCents: true } });
        if (!p || p.priceCents !== l.proposedPriceCents) { skipped.push(l.name); continue; }
        await tx.product.update({ where: { id: l.productId }, data: { priceCents: l.currentPriceCents } });
        await tx.priceHistory.create({ data: { productId: l.productId, field: "priceCents", oldValueCents: p.priceCents, newValueCents: l.currentPriceCents, source: "price_revision_rollback", changedById: actorId, reason } });
      } else {
        const v = await tx.productVariant.findUnique({ where: { id: l.variantId }, select: { priceCents: true } });
        if (!v) { skipped.push(l.name); continue; }
        await tx.productVariant.update({ where: { id: l.variantId }, data: { priceCents: l.currentVariantPriceCents } });
        await tx.priceHistory.create({ data: { productId: l.productId, variantId: l.variantId, field: "priceCents", oldValueCents: v.priceCents, newValueCents: l.currentPriceCents, source: "price_revision_rollback", changedById: actorId, reason } });
      }
      restored++;
    }
    await tx.priceRevision.update({ where: { id: r.id }, data: { status: "rolled_back", rolledBackAt: new Date(), rolledBackById: actorId } });
  }, { timeout: 120_000 });
  await audit({ actorId, action: "price.revision_rollback", entityType: "PriceRevision", entityId: r.id, changes: { restored, skipped: skipped.length } });
  return { restored, skipped };
}

/** Ligne du moteur → ligne du tableau maître. */
export const engineToMaster = (l: EngineLine): MasterRow => ({
  productId: l.productId, variantId: l.variantId, name: l.name, category: l.category, status: l.productStatus, sku: l.sku, cjProductId: l.cjProductId, cjVariantId: l.cjVariantId,
  stock: l.stock, availability: l.availability, inheritsPrice: l.inheritsPrice, costCents: l.costCents, freightCents: l.freightCents, freightMethod: l.freightMethod, freightAt: l.freightAt,
  syncedAt: l.syncedAt, currentPriceCents: l.currentPriceCents, proposedPriceCents: l.main.proposedPriceCents, computedPriceCents: l.main.proposedPriceCents,
  altProposedPriceCents: l.alt?.proposedPriceCents ?? null, reliability: l.reliability, issues: l.issues,
});

/** Ligne enregistrée d'une version → ligne du tableau maître. */
export const lineToMaster = (l: Prisma.PriceRevisionLineGetPayload<object>): MasterRow => ({
  productId: l.productId, variantId: l.variantId, name: l.name, category: l.category, status: l.productStatus, sku: l.sku, cjProductId: l.cjProductId, cjVariantId: l.cjVariantId,
  stock: l.stock, availability: l.availability, inheritsPrice: l.inheritsPrice, costCents: l.costCents, freightCents: l.freightCents, freightMethod: l.freightMethod, freightAt: l.freightCheckedAt,
  syncedAt: l.syncedAt, currentPriceCents: l.currentPriceCents, proposedPriceCents: l.proposedPriceCents, computedPriceCents: l.computedPriceCents,
  altProposedPriceCents: l.altProposedPriceCents, reliability: l.reliability, issues: l.issues, selected: l.selected, appliedAt: l.appliedAt,
});

/** Inventaire produit par produit (identifiants stables), pour l'export d'inventaire. */
export async function inventoryRows() {
  const rows = await db.product.findMany({ orderBy: [{ name: "asc" }, { id: "asc" }], select: productSelect });
  return rows.map((p) => ({
    id: p.id, sku: p.sku, name: p.name, status: p.deletedAt ? "SUPPRIMÉ" : p.status, category: p.primaryCategory?.name ?? "", availability: p.availability,
    cjPid: p.supplierReference ?? p.supplierProducts.find((l) => l.externalProductId)?.externalProductId ?? "", links: p.supplierProducts.length,
    variants: p.variants.length, images: p._count.images, costCents: p.costPriceCents, priceCents: p.priceCents,
    lastSync: latest(p.supplierProducts.map((l) => l.lastSyncedAt)), origin: p.supplierProducts.length || p.supplierReference ? "CJ" : p.supplierId ? "fournisseur sans référence" : "manuel",
  }));
}
