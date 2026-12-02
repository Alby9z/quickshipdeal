import { breakdown, RELIABILITY_LABEL, type Reliability } from "./revision";

/**
 * Tableau tarifaire maître : une ligne par produit et une ligne par variante, identifiées par leurs
 * identifiants internes (jamais par le nom seul). Généré depuis une seule lecture de la base
 * (une version de proposition), donc jamais deux exports contradictoires pour une même version.
 */
export type MasterRow = {
  productId: string;
  variantId: string | null;
  name: string;
  category: string | null;
  status: string | null;
  sku: string | null;
  cjProductId: string | null;
  cjVariantId: string | null;
  stock: number | null;
  availability: string | null;
  inheritsPrice: boolean;
  costCents: number | null;
  freightCents: number | null;
  freightMethod: string | null;
  freightAt: Date | null;
  syncedAt: Date | null;
  currentPriceCents: number;
  proposedPriceCents: number | null;
  computedPriceCents: number | null;
  altProposedPriceCents: number | null;
  reliability: string;
  issues: string[];
  selected?: boolean;
  appliedAt?: Date | null;
};

export type MasterParams = { vatBps: number; altVatBps: number | null; extraCents?: number; markupBps: number };

const e = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
const pct = (b: number | null | undefined) => (b == null ? "" : (b / 100).toFixed(1).replace(".", ","));
const q = (s: string | null | undefined) => `"${(s ?? "").replace(/"/g, '""')}"`;
const d = (x: Date | null | undefined) => (x ? x.toISOString().slice(0, 16).replace("T", " ") : "");
export const vatLabel = (bps: number) => (bps === 0 ? "Franchise en base (sans TVA)" : `TVA ${bps / 100} %`);

export const MASTER_HEAD = [
  "Identifiant produit", "Identifiant variante", "SKU", "Nom", "Catégorie", "Statut", "Référence CJ produit (pid)", "Référence CJ variante (vid)", "Stock CJ", "Disponibilité",
  "Suit le prix du produit", "Coût CJ HT (€)", "Livraison CJ (€)", "Méthode d'expédition", "Frais de paiement estimés (€)", "Autres coûts (€)", "Coût complet (€)",
  "Régime TVA", "Prix actuel TTC (€)", "Prix proposé TTC (€)", "Prix proposé HT (€)", "Variation (€)", "Variation (%)",
  "Marge brute proposée HT (€)", "Marge actuelle après coûts (€)", "Marge proposée après coûts (€)", "Taux de marge nette (%)", "Majoration sur coût complet (%)",
  "Simulation : régime", "Simulation : prix proposé TTC (€)", "Simulation : marge après coûts (€)",
  "Fiabilité", "Dernière synchro CJ", "Transport calculé le", "Prix modifié à la main", "Sélectionné", "Appliqué le", "Problèmes détectés",
];

export function masterLine(r: MasterRow, p: MasterParams) {
  const ok = r.costCents != null && r.costCents > 0 && r.freightCents != null;
  const main = { vatBps: p.vatBps, extraCents: p.extraCents };
  const cur = ok ? breakdown(r.currentPriceCents, r.costCents!, r.freightCents!, main) : null;
  const prop = ok && r.proposedPriceCents != null ? breakdown(r.proposedPriceCents, r.costCents!, r.freightCents!, main) : null;
  const alt = ok && p.altVatBps != null && r.altProposedPriceCents != null ? breakdown(r.altProposedPriceCents, r.costCents!, r.freightCents!, { vatBps: p.altVatBps, extraCents: p.extraCents }) : null;
  const diff = r.proposedPriceCents != null ? r.proposedPriceCents - r.currentPriceCents : null;
  return [
    r.productId, r.variantId ?? "", q(r.sku), q(r.name), q(r.category), r.status ?? "", q(r.cjProductId), q(r.cjVariantId), r.stock ?? "", r.availability ?? "",
    r.variantId ? (r.inheritsPrice ? "oui" : "non") : "", e(r.costCents), e(r.freightCents), q(r.freightMethod), e(prop?.feeCents), e(p.extraCents ?? 0), e(prop?.fullCostCents),
    vatLabel(p.vatBps), e(r.currentPriceCents), e(r.proposedPriceCents), e(prop?.netCents), e(diff), diff != null && r.currentPriceCents > 0 ? pct(Math.round((diff * 10_000) / r.currentPriceCents)) : "",
    prop ? e(prop.netCents - r.costCents!) : "", e(cur?.netMarginCents), e(prop?.netMarginCents), pct(prop?.marginRateBps), pct(prop?.markupBps),
    p.altVatBps == null ? "" : vatLabel(p.altVatBps), e(r.altProposedPriceCents), e(alt?.netMarginCents),
    RELIABILITY_LABEL[r.reliability as Reliability] ?? r.reliability, d(r.syncedAt), d(r.freightAt),
    r.computedPriceCents != null && r.proposedPriceCents !== r.computedPriceCents ? `oui (calculé ${e(r.computedPriceCents)})` : "non",
    r.selected == null ? "" : r.selected ? "oui" : "non", d(r.appliedAt), q(r.issues.join(" ; ")),
  ].join(";");
}

export function masterCsv(rows: MasterRow[], p: MasterParams) {
  return "﻿" + [MASTER_HEAD.join(";"), ...rows.map((r) => masterLine(r, p))].join("\r\n");
}

/** Résumé chiffré d'une version (lignes produit uniquement, plus le décompte des variantes). */
export function masterSummary(rows: MasterRow[], p: MasterParams) {
  const products = rows.filter((r) => !r.variantId);
  const priced = products.filter((r) => r.proposedPriceCents != null);
  const margin = (r: MasterRow, price: number | null, vat: number) => (r.costCents && r.freightCents != null && price != null ? breakdown(price, r.costCents, r.freightCents, { vatBps: vat, extraCents: p.extraCents }).netMarginCents : null);
  const variation = priced.map((r) => ((r.proposedPriceCents! - r.currentPriceCents) / r.currentPriceCents) * 100).sort((a, b) => a - b);
  const median = variation.length ? variation[Math.floor(variation.length / 2)]! : 0;
  return {
    products: products.length,
    variants: rows.length - products.length,
    published: products.filter((r) => r.status === "PUBLISHED").length,
    draft: products.filter((r) => r.status === "DRAFT").length,
    priced: priced.length,
    toCheck: products.filter((r) => r.reliability === "a_verifier").length,
    medium: products.filter((r) => r.reliability === "moyenne").length,
    reliable: products.filter((r) => r.reliability === "fiable").length,
    up: priced.filter((r) => r.proposedPriceCents! > r.currentPriceCents).length,
    down: priced.filter((r) => r.proposedPriceCents! < r.currentPriceCents).length,
    same: priced.filter((r) => r.proposedPriceCents === r.currentPriceCents).length,
    avgVariationPct: variation.length ? variation.reduce((a, b) => a + b, 0) / variation.length : 0,
    medianVariationPct: median,
    lossAtCurrent: products.filter((r) => (margin(r, r.currentPriceCents, p.vatBps) ?? 0) < 0).length,
    lossAtCurrentAlt: p.altVatBps == null ? null : products.filter((r) => (margin(r, r.currentPriceCents, p.altVatBps!) ?? 0) < 0).length,
    variantsLossAtCurrent: rows.filter((r) => r.variantId && (margin(r, r.currentPriceCents, p.vatBps) ?? 0) < 0).length,
  };
}

export function summaryCsv(s: ReturnType<typeof masterSummary>, p: MasterParams, extra: [string, string | number][] = []) {
  const rows: [string, string | number][] = [
    ["Majoration visée sur coût complet (%)", p.markupBps / 100],
    ["Régime TVA du calcul", vatLabel(p.vatBps)],
    ["Simulation parallèle", p.altVatBps == null ? "aucune" : vatLabel(p.altVatBps)],
    ["Produits", s.products], ["dont publiés", s.published], ["dont brouillons", s.draft], ["Variantes", s.variants],
    ["Produits avec prix proposé", s.priced], ["Produits à vérifier (aucun prix proposé)", s.toCheck], ["Fiabilité moyenne", s.medium], ["Fiables", s.reliable],
    ["Hausses", s.up], ["Baisses", s.down], ["Inchangés", s.same],
    ["Variation moyenne (%)", s.avgVariationPct.toFixed(1).replace(".", ",")], ["Variation médiane (%)", s.medianVariationPct.toFixed(1).replace(".", ",")],
    ["Produits à perte au prix actuel (régime du calcul)", s.lossAtCurrent], ["Variantes à perte au prix actuel", s.variantsLossAtCurrent],
    ...(s.lossAtCurrentAlt == null ? [] : ([["Produits à perte au prix actuel (simulation)", s.lossAtCurrentAlt]] as [string, number][])),
    ...extra,
  ];
  return "﻿" + ["Indicateur;Valeur", ...rows.map(([k, v]) => `${q(k)};${v}`)].join("\r\n");
}
