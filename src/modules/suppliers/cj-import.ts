import "server-only";
import sanitizeHtml from "sanitize-html";
import type { AvailabilityStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { slugify } from "@/lib/utils";
import { getCjProduct, type CjProductDetail } from "@/integrations/cj/catalog";
import { applicableVatBps, priceFromMarginRule } from "@/modules/pricing/pricing";
import { getSetting } from "@/modules/settings/service";
import { resolveShopCategory } from "./cj";

/** Conversion d'un prix CJ (centimes USD) en centimes EUR avec le taux saisi par l'administrateur. */
export function usdToEurCents(usdCents: number, rate: number) {
  return Math.round(usdCents * rate);
}

export function availabilityFromStock(qty: number | null): AvailabilityStatus {
  if (qty == null) return "ON_ORDER";
  if (qty <= 0) return "OUT_OF_STOCK";
  if (qty <= 5) return "LOW_STOCK";
  return "IN_STOCK";
}

/** Description CJ (HTML) → texte simple : balises retirées, paragraphes conservés, images ignorées. */
export function cjDescriptionToText(html: string | null): string | null {
  if (!html) return null;
  const withBreaks = html.replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d)>/gi, "\n");
  const text = sanitizeHtml(withBreaks, { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;|\u00a0/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n\n");
  return text || null;
}

export async function uniqueSlug(base: string) {
  const root = slugify(base) || "produit";
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? root : `${root}-${i + 1}`;
    if (!(await db.product.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
  return `${root}-${Date.now()}`;
}

export type ImportResult = { productId: string; name: string; variants: number; categoryLinked: boolean };

/**
 * Importe un produit CJ comme BROUILLON : photos, description, variantes, références CJ (pid / vid),
 * prix d'achat convertis en euros et prix de vente calculés par la règle de marge du fournisseur.
 * Rien n'est publié automatiquement : l'administrateur relit (traduction, prix) puis publie.
 */
export async function importCjProduct(supplierId: string, pid: string, actorId?: string, preloaded?: CjProductDetail): Promise<ImportResult> {
  const supplier = await db.supplier.findFirst({ where: { id: supplierId, deletedAt: null } });
  if (!supplier || supplier.type !== "CJDROPSHIPPING") throw new AppError("Fournisseur CJ introuvable.");
  if (supplier.marginRuleType === "none") throw new AppError("Définissez d'abord la règle de marge du fournisseur CJ (fiche fournisseur) : elle sert à calculer le prix de vente.");
  const [{ usdToEurRate }, tax] = await Promise.all([getSetting("cj"), getSetting("tax")]);
  if (!usdToEurRate) throw new AppError("Renseignez d'abord le taux de conversion USD → EUR (page Catalogue CJ).");

  const existing = await db.supplierProduct.findFirst({ where: { supplierId, externalProductId: pid, productId: { not: null } }, select: { productId: true } });
  if (existing?.productId) throw new AppError("Ce produit CJ est déjà importé.");

  const cj = preloaded ?? (await getCjProduct(pid));
  const vat = applicableVatBps(tax.defaultVatRateBps, tax.vatMode);
  const rule = { type: supplier.marginRuleType, value: supplier.marginRuleValue };
  const cost = (usd: number | null) => (usd == null ? null : usdToEurCents(usd, usdToEurRate));
  const price = (costCents: number | null) => (costCents == null ? null : priceFromMarginRule(costCents, rule, vat));

  const variants = cj.variants.map((v) => {
    const c = cost(v.priceUsdCents ?? cj.priceUsdCents);
    return { ...v, costCents: c, priceCents: price(c) };
  });
  const productCost = cost(cj.priceUsdCents) ?? variants.find((v) => v.costCents != null)?.costCents ?? null;
  const productPrice = price(productCost);
  if (productCost == null || productPrice == null) throw new AppError("CJ ne fournit pas de prix pour ce produit : import impossible sans prix réel.");

  const categoryId = await resolveShopCategory(supplierId, cj.categoryId);
  const totalStock = variants.length ? variants.reduce<number | null>((sum, v) => (v.inventory == null ? sum : (sum ?? 0) + v.inventory), null) : null;
  const multi = variants.length > 1;
  const slug = await uniqueSlug(cj.name);
  const raw = cj.raw as Prisma.InputJsonValue;

  const product = await db.$transaction(async (tx) => {
    const p = await tx.product.create({
      data: {
        name: cj.name,
        slug,
        sku: `CJ-${cj.sku}`.slice(0, 64),
        description: cjDescriptionToText(cj.description),
        status: "DRAFT",
        primaryCategoryId: categoryId,
        costPriceCents: productCost,
        priceCents: productPrice,
        vatRateBps: tax.defaultVatRateBps,
        availability: availabilityFromStock(totalStock),
        trackInventory: false, // stock tenu par CJ, mis à jour par la synchronisation
        weightGrams: cj.weightGrams ? Math.round(cj.weightGrams) : null,
        leadTimeMinDays: supplier.processingDaysMin != null && supplier.shippingDaysMin != null ? supplier.processingDaysMin + supplier.shippingDaysMin : null,
        leadTimeMaxDays: supplier.processingDaysMax != null && supplier.shippingDaysMax != null ? supplier.processingDaysMax + supplier.shippingDaysMax : null,
        supplierId,
        supplierReference: cj.pid,
        images: { create: cj.images.slice(0, 10).map((url, i) => ({ url, alt: cj.name, position: i })) },
        ...(categoryId ? { categories: { create: { categoryId } } } : {}),
      },
    });
    await tx.priceHistory.create({ data: { productId: p.id, field: "priceCents", oldValueCents: null, newValueCents: productPrice, source: "cj_import", reason: `Import CJ ${cj.pid}`, changedById: actorId } });

    if (!multi) {
      const v = variants[0];
      await tx.supplierProduct.create({
        data: { supplierId, productId: p.id, externalSku: v?.sku ?? cj.sku, externalId: v?.vid ?? null, externalProductId: cj.pid, title: cj.name, costPriceCents: productCost, currency: "EUR", availability: availabilityFromStock(totalStock), stockQuantity: totalStock, rawData: raw, lastSyncedAt: new Date() },
      });
    } else {
      for (const [i, v] of variants.entries()) {
        const pv = await tx.productVariant.create({
          data: {
            productId: p.id,
            sku: `CJ-${v.sku}`.slice(0, 64),
            name: v.name,
            options: v.options,
            priceCents: v.priceCents !== productPrice ? v.priceCents : null,
            costPriceCents: v.costCents,
            availability: availabilityFromStock(v.inventory),
            position: i,
          },
        });
        await tx.supplierProduct.create({
          data: { supplierId, productId: p.id, variantId: pv.id, externalSku: v.sku, externalId: v.vid, externalProductId: cj.pid, title: `${cj.name} — ${v.name}`, costPriceCents: v.costCents, currency: "EUR", availability: availabilityFromStock(v.inventory), stockQuantity: v.inventory, rawData: v as unknown as Prisma.InputJsonValue, lastSyncedAt: new Date() },
        });
      }
    }
    return p;
  }, { timeout: 30_000 });

  return { productId: product.id, name: product.name, variants: multi ? variants.length : 0, categoryLinked: Boolean(categoryId) };
}
