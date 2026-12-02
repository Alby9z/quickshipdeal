import { db } from "@/lib/db";
import { estimatedMarginCents } from "@/modules/suppliers/cj-curated-import";
import { applicableVatBps } from "@/modules/pricing/pricing";
import { getSetting } from "@/modules/settings/service";

/**
 * Audit qualité du catalogue publié (lecture seule).
 * Chaque contrôle renvoie un nombre et quelques exemples (slug) pour corriger depuis l'admin.
 */
export type CatalogIssue = { key: string; label: string; severity: "bloquant" | "important" | "mineur"; count: number; examples: string[] };

export type CatalogAudit = {
  generatedAt: string;
  products: { published: number; draft: number; archived: number };
  categories: { visible: number; withProducts: number; empty: string[]; thin: { slug: string; count: number }[] };
  priceRange: { minCents: number; medianCents: number; maxCents: number };
  issues: CatalogIssue[];
};

const MAX_EXAMPLES = 8;

function effectivePrice(p: { priceCents: number; salePriceCents: number | null; saleStartsAt: Date | null; saleEndsAt: Date | null }, now: Date) {
  const onSale = p.salePriceCents != null && p.salePriceCents < p.priceCents && (!p.saleStartsAt || p.saleStartsAt <= now) && (!p.saleEndsAt || p.saleEndsAt > now);
  return onSale ? p.salePriceCents! : p.priceCents;
}

/** Transport CJ estimé à l'import, relu dans le journal (aucun appel CJ ici). */
async function freightByProduct() {
  const logs = await db.auditLog.findMany({
    where: { action: { in: ["supplier.cj_curated_item", "supplier.cj_discovery_item"] } },
    orderBy: { createdAt: "asc" },
    select: { changes: true },
  });
  const map = new Map<string, number>();
  for (const l of logs) {
    const c = l.changes as { productId?: string; freightCents?: number } | null;
    if (c?.productId && typeof c.freightCents === "number") map.set(c.productId, c.freightCents);
  }
  return map;
}

export async function catalogAudit(now = new Date()): Promise<CatalogAudit> {
  const [counts, products, categories, freight, tax] = await Promise.all([
    db.product.groupBy({ by: ["status"], where: { deletedAt: null }, _count: true }),
    db.product.findMany({
      where: { status: "PUBLISHED", deletedAt: null },
      select: {
        id: true, slug: true, name: true, shortDescription: true, description: true, priceCents: true, compareAtCents: true,
        salePriceCents: true, saleStartsAt: true, saleEndsAt: true, costPriceCents: true, vatRateBps: true, availability: true,
        primaryCategoryId: true, leadTimeMinDays: true, leadTimeMaxDays: true, weightGrams: true, euResponsiblePerson: true,
        primaryCategory: { select: { isVisible: true, parentId: true, _count: { select: { children: true } } } },
        images: { select: { alt: true, url: true } },
        variants: { where: { isActive: true }, select: { name: true, priceCents: true, costPriceCents: true } },
      },
    }),
    db.category.findMany({ where: { isVisible: true }, select: { slug: true, parentId: true, _count: { select: { primaryProducts: { where: { status: "PUBLISHED", deletedAt: null } } } } } }),
    freightByProduct(),
    getSetting("tax"),
  ]);
  // Même règle que l'import CJ : la TVA n'est déduite qu'en régime « TVA standard ».
  const vat = (rate: number) => applicableVatBps(rate, tax.vatMode);

  const issues: CatalogIssue[] = [];
  const add = (key: string, label: string, severity: CatalogIssue["severity"], hits: string[]) => {
    if (hits.length) issues.push({ key, label, severity, count: hits.length, examples: hits.slice(0, MAX_EXAMPLES) });
  };

  const names = new Map<string, string[]>();
  for (const p of products) {
    const k = p.name.toLowerCase().replace(/\s+/g, " ").trim();
    names.set(k, [...(names.get(k) ?? []), p.slug]);
  }

  const by = (f: (p: (typeof products)[number]) => boolean) => products.filter(f).map((p) => p.slug);

  add("no_image", "Produit publié sans image", "bloquant", by((p) => p.images.length === 0));
  add("no_category", "Produit sans catégorie visible", "bloquant", by((p) => !p.primaryCategoryId || p.primaryCategory?.isVisible === false));
  add("in_universe_root", "Rangé directement dans un univers qui a des sous-catégories (à classer dans une sous-catégorie)", "important", by((p) => !!p.primaryCategory && p.primaryCategory.parentId == null && p.primaryCategory._count.children > 0));
  add("bad_price", "Prix nul ou négatif", "bloquant", by((p) => p.priceCents <= 0));
  add("variant_below_cost", "Variante vendue sous son coût d'achat", "bloquant", by((p) => p.variants.some((v) => v.priceCents != null && v.costPriceCents != null && v.priceCents * 10_000 / (10_000 + vat(p.vatRateBps)) <= v.costPriceCents)));
  const margin = (p: (typeof products)[number], vatBps: number) => {
    const f = freight.get(p.id);
    if (f == null || !p.costPriceCents) return null;
    const worstCost = Math.max(p.costPriceCents, ...p.variants.map((v) => v.costPriceCents ?? 0));
    return estimatedMarginCents(effectivePrice(p, now), vatBps, worstCost, f, 0);
  };
  add("loss_with_free_shipping", "Marge négative estimée (livraison offerte, transport CJ et frais Stripe déduits, régime de TVA actuel)", "bloquant", by((p) => (margin(p, vat(p.vatRateBps)) ?? 0) < 0));
  if (tax.vatMode !== "STANDARD") {
    add("loss_if_vat_standard", "Deviendrait à perte si la boutique passe en TVA standard (prix à revoir avant ce changement)", "important", by((p) => (margin(p, p.vatRateBps) ?? 0) < 0));
  }
  add("fake_compare_at", "Ancien prix barré inférieur ou égal au prix (promotion trompeuse)", "bloquant", by((p) => p.compareAtCents != null && p.compareAtCents <= effectivePrice(p, now)));
  add("no_cost", "Coût d'achat inconnu (marge non vérifiable)", "important", by((p) => !p.costPriceCents));
  add("no_freight", "Transport CJ non journalisé à l'import (marge à revérifier)", "mineur", by((p) => !!p.costPriceCents && !freight.has(p.id)));
  add("short_description", "Description absente ou trop courte (< 200 caractères)", "important", by((p) => (p.description ?? "").replace(/[#*_>\-\s]+/g, " ").trim().length < 200));
  add("no_short_description", "Résumé (description courte) absent", "mineur", by((p) => !p.shortDescription?.trim()));
  add("image_alt", "Image sans texte alternatif", "mineur", by((p) => p.images.some((i) => !i.alt?.trim())));
  add("single_image", "Une seule image", "mineur", by((p) => p.images.length === 1));
  add("long_name", "Nom trop long pour les résultats Google (> 70 caractères)", "mineur", by((p) => p.name.length > 70));
  add("duplicate_name", "Nom identique à un autre produit", "important", [...names.values()].filter((s) => s.length > 1).flat());
  add("no_lead_time", "Délai de livraison non renseigné", "important", by((p) => p.leadTimeMinDays == null || p.leadTimeMaxDays == null));
  add("out_of_stock", "Publié mais en rupture", "mineur", by((p) => p.availability === "OUT_OF_STOCK"));
  add("no_eu_responsible", "Responsable UE (règlement GPSR) non renseigné", "important", by((p) => !p.euResponsiblePerson?.trim()));
  add("cny_chars", "Caractères chinois restants dans le texte", "important", by((p) => /[一-鿿]/.test(`${p.name} ${p.description ?? ""} ${p.variants.map((v) => v.name).join(" ")}`)));
  add("brand_terms", "Marque tierce citée (risque contrefaçon / parasitisme)", "important", by((p) => /\b(apple|iphone|airpods|samsung|xiaomi|nike|adidas|disney|marvel|pokemon|lego|dyson)\b/i.test(`${p.name} ${p.description ?? ""}`)));

  const sorted = products.map((p) => effectivePrice(p, now)).sort((a, b) => a - b);
  const subcats = categories.filter((c) => c.parentId);
  const order = { bloquant: 0, important: 1, mineur: 2 } as const;

  return {
    generatedAt: now.toISOString(),
    products: {
      published: counts.find((c) => c.status === "PUBLISHED")?._count ?? 0,
      draft: counts.find((c) => c.status === "DRAFT")?._count ?? 0,
      archived: counts.find((c) => c.status === "ARCHIVED")?._count ?? 0,
    },
    categories: {
      visible: categories.length,
      withProducts: categories.filter((c) => c._count.primaryProducts > 0).length,
      empty: subcats.filter((c) => c._count.primaryProducts === 0).map((c) => c.slug),
      thin: subcats.filter((c) => c._count.primaryProducts > 0 && c._count.primaryProducts < 6).map((c) => ({ slug: c.slug, count: c._count.primaryProducts })),
    },
    priceRange: { minCents: sorted[0] ?? 0, medianCents: sorted[Math.floor(sorted.length / 2)] ?? 0, maxCents: sorted.at(-1) ?? 0 },
    issues: issues.sort((a, b) => order[a.severity] - order[b.severity] || b.count - a.count),
  };
}
