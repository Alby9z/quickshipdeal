import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { getSetting } from "@/modules/settings/service";
import { breakdown, proposePrice, reliability, type Reliability, type RevisionParams } from "./revision";

/**
 * Données de révision des prix, lues en base uniquement (aucun appel CJ) :
 * - coût CJ : coût d'achat du produit / de la variante, recopié par la synchronisation horaire ;
 * - transport CJ vers la France : estimé à l'import (variante la plus lourde) et journalisé ;
 * - frais de paiement Stripe estimés.
 */

export type RevisionVariantRow = {
  variantId: string;
  name: string;
  costCents: number | null;
  currentPriceCents: number; // prix effectif (variante ou, à défaut, produit)
  rawPriceCents: number | null; // valeur en base (null = prix du produit)
  proposedPriceCents: number | null;
};

export type RevisionRow = {
  productId: string;
  slug: string;
  name: string;
  status: string;
  category: string | null;
  costCents: number | null;
  maxCostCents: number | null;
  freightCents: number | null;
  freightAt: string | null;
  costSyncedAt: string | null;
  currentPriceCents: number;
  proposedPriceCents: number | null;
  variationBps: number | null;
  /** Décomposition au prix proposé, sur la variante la moins rentable. */
  proposed: ReturnType<typeof breakdown> | null;
  /** Décomposition au prix actuel, sur la variante la moins rentable (livraison offerte). */
  current: ReturnType<typeof breakdown> | null;
  /** Bonus quand le client paie la livraison (article seul sous le seuil), HT. */
  shippingBonusCents: number;
  freeShippingAtProposed: boolean;
  reliability: Reliability;
  issues: string[];
  variants: RevisionVariantRow[];
};

/** Transport CJ journalisé à l'import, par produit (dernière estimation). */
export async function freightByProduct() {
  const logs = await db.auditLog.findMany({
    where: { action: { in: ["supplier.cj_curated_item", "supplier.cj_discovery_item", "price.freight_estimate"] } },
    orderBy: { createdAt: "asc" },
    select: { changes: true, createdAt: true },
  });
  const map = new Map<string, { cents: number; at: Date }>();
  for (const l of logs) {
    const c = l.changes as { productId?: string; freightCents?: number } | null;
    if (c?.productId && typeof c.freightCents === "number") map.set(c.productId, { cents: c.freightCents, at: l.createdAt });
  }
  return map;
}

export async function computeRevisionRows(params: RevisionParams, opts: { includeDrafts?: boolean; now?: Date } = {}): Promise<RevisionRow[]> {
  const now = opts.now ?? new Date();
  const [products, freight, rates] = await Promise.all([
    db.product.findMany({
      where: { deletedAt: null, status: opts.includeDrafts ? { in: ["PUBLISHED", "DRAFT"] } : "PUBLISHED" },
      orderBy: { name: "asc" },
      select: {
        id: true, slug: true, name: true, status: true, priceCents: true, costPriceCents: true,
        primaryCategory: { select: { name: true } },
        variants: { where: { isActive: true }, orderBy: { position: "asc" }, select: { id: true, name: true, priceCents: true, costPriceCents: true } },
        supplierProducts: { select: { lastSyncedAt: true, costPriceCents: true } },
      },
    }),
    freightByProduct(),
    // Tarif France offrant la livraison gratuite (seuil le plus bas) : c'est lui qui décide du port payé par le client.
    db.shippingRate.findMany({ where: { isActive: true, countries: { has: "FR" }, freeAboveCents: { not: null } }, orderBy: { freeAboveCents: "asc" }, take: 1, select: { priceCents: true, freeAboveCents: true } }),
  ]);
  const rate = rates[0] ?? null;

  return products.map((p) => {
    const f = freight.get(p.id) ?? null;
    const freightCents = f?.cents ?? null;
    const cost = p.costPriceCents > 0 ? p.costPriceCents : null;
    const synced = p.supplierProducts.map((s) => s.lastSyncedAt).filter((d): d is Date => !!d).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    const proposed = proposePrice(cost, freightCents, params);

    const variants: RevisionVariantRow[] = p.variants.map((v) => {
      const vCost = v.costPriceCents && v.costPriceCents > 0 ? v.costPriceCents : cost;
      return { variantId: v.id, name: v.name, costCents: vCost, currentPriceCents: v.priceCents ?? p.priceCents, rawPriceCents: v.priceCents, proposedPriceCents: proposePrice(vCost, freightCents, params) };
    });
    // La variante la moins rentable sert de référence pour la marge (prudence).
    const pairs = variants.length ? variants.map((v) => ({ cost: v.costCents, current: v.currentPriceCents, proposed: v.proposedPriceCents })) : [{ cost, current: p.priceCents, proposed }];
    const worstOf = (key: "current" | "proposed") => {
      const list = pairs.filter((x) => x.cost != null && freightCents != null && x[key] != null).map((x) => breakdown(x[key]!, x.cost!, freightCents!, params));
      return list.sort((a, b) => a.markupBps - b.markupBps)[0] ?? null;
    };
    const maxCost = pairs.map((x) => x.cost).filter((c): c is number => c != null);
    const rel = reliability({ costCents: cost, freightCents, costSyncedAt: synced, freightAt: f?.at ?? null, variantCostMissing: p.variants.some((v) => !v.costPriceCents) && p.variants.length > 0 }, now);
    const shippingBonus = proposed != null && rate && !(rate.freeAboveCents != null && proposed >= rate.freeAboveCents) ? Math.round((rate.priceCents * 10_000) / (10_000 + params.vatBps)) : 0;

    return {
      productId: p.id,
      slug: p.slug,
      name: p.name,
      status: p.status,
      category: p.primaryCategory?.name ?? null,
      costCents: cost,
      maxCostCents: maxCost.length ? Math.max(...maxCost) : null,
      freightCents,
      freightAt: f?.at.toISOString() ?? null,
      costSyncedAt: synced?.toISOString() ?? null,
      currentPriceCents: p.priceCents,
      proposedPriceCents: proposed,
      variationBps: proposed != null && p.priceCents > 0 ? Math.round(((proposed - p.priceCents) * 10_000) / p.priceCents) : null,
      proposed: worstOf("proposed"),
      current: worstOf("current"),
      shippingBonusCents: shippingBonus,
      freeShippingAtProposed: proposed != null && !!rate && rate.freeAboveCents != null && proposed >= rate.freeAboveCents,
      reliability: rel.level,
      issues: rel.issues,
      variants,
    };
  });
}

/** Enregistre une proposition (brouillon). Aucun prix n'est modifié. */
export async function createRevision(params: RevisionParams & { note?: string }, actorId?: string) {
  const rows = await computeRevisionRows(params);
  const lines: Prisma.PriceRevisionLineCreateManyRevisionInput[] = [];
  for (const r of rows) {
    const base = { productId: r.productId, freightCents: r.freightCents, reliability: r.reliability, issues: r.issues, selected: r.reliability !== "faible" && r.proposedPriceCents != null };
    const bd = r.proposedPriceCents != null && r.costCents != null && r.freightCents != null ? breakdown(r.proposedPriceCents, r.costCents, r.freightCents, params) : null;
    const cur = r.costCents != null && r.freightCents != null ? breakdown(r.currentPriceCents, r.costCents, r.freightCents, params) : null;
    lines.push({ ...base, name: r.name, costCents: r.costCents, feeCents: bd?.feeCents ?? null, fullCostCents: bd?.fullCostCents ?? null, currentPriceCents: r.currentPriceCents, proposedPriceCents: r.proposedPriceCents, netMarginCents: bd?.netMarginCents ?? null, currentMarginCents: cur?.netMarginCents ?? null });
    for (const v of r.variants) {
      const vb = v.proposedPriceCents != null && v.costCents != null && r.freightCents != null ? breakdown(v.proposedPriceCents, v.costCents, r.freightCents, params) : null;
      const vc = v.costCents != null && r.freightCents != null ? breakdown(v.currentPriceCents, v.costCents, r.freightCents, params) : null;
      lines.push({ ...base, selected: base.selected && v.proposedPriceCents != null, variantId: v.variantId, name: `${r.name} — ${v.name}`, costCents: v.costCents, feeCents: vb?.feeCents ?? null, fullCostCents: vb?.fullCostCents ?? null, currentPriceCents: v.currentPriceCents, currentVariantPriceCents: v.rawPriceCents, proposedPriceCents: v.proposedPriceCents, netMarginCents: vb?.netMarginCents ?? null, currentMarginCents: vc?.netMarginCents ?? null });
    }
  }
  const revision = await db.priceRevision.create({
    data: { markupBps: params.markupBps, vatBps: params.vatBps, extraCents: params.extraCents ?? 0, note: params.note, createdById: actorId, lines: { createMany: { data: lines } } },
  });
  await audit({ actorId, action: "price.revision_create", entityType: "PriceRevision", entityId: revision.id, changes: { markupBps: params.markupBps, vatBps: params.vatBps, products: rows.length, lines: lines.length } });
  return { revision, products: rows.length, lines: lines.length };
}

export async function setLineSelection(revisionId: string, lineIds: string[], selected: boolean) {
  const r = await db.priceRevision.findUniqueOrThrow({ where: { id: revisionId } });
  if (r.status !== "draft") throw new AppError("Cette proposition n'est plus modifiable.");
  // Une ligne de fiabilité faible n'a pas de prix proposé fiable : jamais sélectionnable.
  return db.priceRevisionLine.updateMany({ where: { revisionId, id: { in: lineIds }, ...(selected ? { reliability: { not: "faible" }, proposedPriceCents: { not: null } } : {}) }, data: { selected } });
}

/**
 * Applique les lignes sélectionnées d'une proposition validée par l'exploitant.
 * Conditions : régime de TVA réglé et identique à celui du calcul, prix inchangé depuis la génération.
 */
export async function applyRevision(revisionId: string, actorId: string) {
  const r = await db.priceRevision.findUniqueOrThrow({ where: { id: revisionId }, include: { lines: { where: { selected: true, proposedPriceCents: { not: null }, reliability: { not: "faible" } } } } });
  if (r.status !== "draft") throw new AppError("Cette proposition a déjà été appliquée ou annulée.");
  const tax = await getSetting("tax");
  const vat = tax.vatMode === "STANDARD" ? tax.defaultVatRateBps : tax.vatMode === "FRANCHISE" ? 0 : null;
  if (vat == null) throw new AppError("Régime de TVA non réglé : choisissez-le dans Paramètres → Fiscalité avant d'appliquer de nouveaux prix.");
  if (vat !== r.vatBps) throw new AppError(`Cette proposition a été calculée avec une TVA de ${r.vatBps / 100} %, différente du régime actuel (${vat / 100} %). Générez une nouvelle proposition.`);

  const productLines = r.lines.filter((l) => !l.variantId);
  const proposedByProduct = new Map(productLines.map((l) => [l.productId, l.proposedPriceCents!]));
  let applied = 0;
  const skipped: string[] = [];
  const reason = `Révision des prix ${r.id}`;

  await db.$transaction(async (tx) => {
    for (const l of productLines) {
      const p = await tx.product.findUnique({ where: { id: l.productId }, select: { priceCents: true, salePriceCents: true } });
      if (!p || p.priceCents !== l.currentPriceCents) { skipped.push(`${l.name} (prix modifié depuis la proposition)`); continue; }
      const next = l.proposedPriceCents!;
      // Un prix promo devenu supérieur ou égal au nouveau prix n'est plus une réduction : on le retire.
      const dropSale = p.salePriceCents != null && p.salePriceCents >= next;
      await tx.product.update({ where: { id: l.productId }, data: { priceCents: next, ...(dropSale ? { salePriceCents: null, saleStartsAt: null, saleEndsAt: null } : {}) } });
      await tx.priceHistory.create({ data: { productId: l.productId, field: "priceCents", oldValueCents: p.priceCents, newValueCents: next, source: "price_revision", changedById: actorId, reason } });
      if (dropSale) await tx.priceHistory.create({ data: { productId: l.productId, field: "salePriceCents", oldValueCents: p.salePriceCents, newValueCents: null, source: "price_revision", changedById: actorId, reason } });
      await tx.priceRevisionLine.update({ where: { id: l.id }, data: { appliedAt: new Date() } });
      applied++;
    }
    for (const l of r.lines.filter((x) => x.variantId)) {
      const v = await tx.productVariant.findUnique({ where: { id: l.variantId! }, select: { priceCents: true } });
      if (!v || v.priceCents !== l.currentVariantPriceCents) { skipped.push(`${l.name} (prix modifié depuis la proposition)`); continue; }
      const productPrice = proposedByProduct.get(l.productId);
      // Même prix que le produit : la variante hérite (null), sinon prix propre.
      const next = productPrice != null && productPrice === l.proposedPriceCents ? null : l.proposedPriceCents!;
      if (next === v.priceCents) continue;
      await tx.productVariant.update({ where: { id: l.variantId! }, data: { priceCents: next } });
      await tx.priceHistory.create({ data: { productId: l.productId, variantId: l.variantId, field: "priceCents", oldValueCents: l.currentPriceCents, newValueCents: l.proposedPriceCents, source: "price_revision", changedById: actorId, reason } });
      await tx.priceRevisionLine.update({ where: { id: l.id }, data: { appliedAt: new Date() } });
      applied++;
    }
    await tx.priceRevision.update({ where: { id: r.id }, data: { status: "applied", appliedAt: new Date(), appliedById: actorId } });
  }, { timeout: 120_000 });

  // La marge automatique du fournisseur (×2,5 sur le coût) écraserait les nouveaux prix à chaque synchronisation.
  const auto = await db.supplier.findMany({ where: { autoApplyMargin: true, deletedAt: null }, select: { id: true, name: true } });
  for (const s of auto) {
    await db.supplier.update({ where: { id: s.id }, data: { autoApplyMargin: false } });
    await audit({ actorId, action: "supplier.auto_margin_off", entityType: "Supplier", entityId: s.id, changes: { reason } });
  }
  await audit({ actorId, action: "price.revision_apply", entityType: "PriceRevision", entityId: r.id, changes: { applied, skipped: skipped.length } });
  return { applied, skipped, autoMarginDisabled: auto.map((s) => s.name) };
}

/** Retour arrière : remet l'ancien prix sur chaque ligne appliquée dont le prix n'a pas changé depuis. */
export async function rollbackRevision(revisionId: string, actorId: string) {
  const r = await db.priceRevision.findUniqueOrThrow({ where: { id: revisionId }, include: { lines: { where: { appliedAt: { not: null } } } } });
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

/** Export CSV (séparateur « ; », Excel FR) d'une proposition. */
export function revisionCsv(rows: RevisionRow[]) {
  const e = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
  const pct = (b: number | null | undefined) => (b == null ? "" : (b / 100).toFixed(1).replace(".", ","));
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const head = ["Produit", "Catégorie", "Statut", "Prix CJ HT (€)", "Prix CJ max variante (€)", "Livraison CJ (€)", "Frais paiement (€)", "Coût complet estimé (€)", "Prix actuel TTC (€)", "Prix proposé TTC (€)", "Variation (%)", "Marge nette actuelle (€)", "Marge nette proposée (€)", "Majoration proposée (%)", "Taux de marge nette (%)", "Livraison offerte au prix proposé", "Variantes", "Fiabilité", "Manques"];
  const lines = rows.map((r) => [q(r.name), q(r.category ?? ""), r.status, e(r.costCents), e(r.maxCostCents), e(r.freightCents), e(r.proposed?.feeCents ?? null), e(r.proposed?.fullCostCents ?? null), e(r.currentPriceCents), e(r.proposedPriceCents), pct(r.variationBps), e(r.current?.netMarginCents ?? null), e(r.proposed?.netMarginCents ?? null), pct(r.proposed?.markupBps), pct(r.proposed?.marginRateBps), r.freeShippingAtProposed ? "oui" : "non", String(r.variants.length), r.reliability, q(r.issues.join(" ; "))].join(";"));
  return "﻿" + [head.join(";"), ...lines].join("\n");
}
