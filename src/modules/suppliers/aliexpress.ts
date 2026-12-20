import "server-only";
import type { Prisma, Supplier } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { aliexpressTokenInfo } from "@/integrations/aliexpress/client";
import { fetchAeCategories, getAeFreight, getAeProduct } from "@/integrations/aliexpress/catalog";
import { pickFreight, variantsShippedFrom, type AeProductDetail, type AeVariant } from "@/integrations/aliexpress/parse";
import { applicableVatBps, priceFromMarginRule } from "@/modules/pricing/pricing";
import { effectiveMarginRule, evaluateSupplierOffer, type MarginRule } from "@/modules/pricing/supplier-margin";
import { getSetting, type AliExpressSettings } from "@/modules/settings/service";
import { cjDescriptionToText, uniqueSlug } from "./cj-import";
import { resolveShopCategory } from "./cj";
import { availabilityFromStock } from "./stock";
import { isAllowedImageUrl } from "@/lib/image-hosts";
import { findProbableDuplicate, loadDuplicateIndex, type DuplicateIndex } from "./duplicates";

/**
 * Deuxième fournisseur : AliExpress Dropshipping (API officielle).
 *
 * Mêmes règles que CJ, avec le MÊME moteur de marge (modules/pricing/supplier-margin.ts) :
 * prix conseillé = règle de marge (celle de CJ si le fournisseur n'en a pas), TVA du régime, arrondi x,90 ;
 * import refusé si la variante la moins rentable ne couvre pas transport + frais Stripe + 1 € (livraison offerte).
 *
 * Spécificités AliExpress :
 * - seules les variantes expédiées depuis un pays autorisé (par défaut l'UE) sont importées ;
 * - prix demandés en euros : pour un acheteur européen ils incluent la TVA payée à AliExpress, non récupérable
 *   sans facture professionnelle → ils sont comptés TELS QUELS comme coût d'achat (hypothèse prudente) ;
 * - transport : option la moins chère livrée en ≤ maxDeliveryDays jours, la plus chère des entrepôts retenus.
 */
export const AE_SKU_PREFIX = "AE-";
export const AE_TRANSLATE_TAG = "ae-a-traduire";

export async function requireAeSupplier(supplierId: string) {
  const s = await db.supplier.findFirst({ where: { id: supplierId, deletedAt: null } });
  if (!s || s.type !== "ALIEXPRESS") throw new AppError("Ce fournisseur n'est pas de type AliExpress.");
  return s;
}

/** Règle de marge de référence : celle du fournisseur historique (CJ). Aucune grille propre à AliExpress. */
export async function referenceMarginRule(): Promise<MarginRule | null> {
  const cj = await db.supplier.findFirst({ where: { type: "CJDROPSHIPPING", deletedAt: null }, orderBy: { createdAt: "asc" }, select: { marginRuleType: true, marginRuleValue: true } });
  return cj ? { type: cj.marginRuleType, value: cj.marginRuleValue } : null;
}

export async function marginRuleFor(supplier: Pick<Supplier, "marginRuleType" | "marginRuleValue">) {
  return effectiveMarginRule({ type: supplier.marginRuleType, value: supplier.marginRuleValue }, await referenceMarginRule());
}

/**
 * Crée la fiche fournisseur AliExpress si elle n'existe pas, DÉSACTIVÉE, avec la règle de marge de CJ recopiée.
 * N'altère jamais la fiche CJ.
 */
export async function ensureAliExpressSupplier() {
  const existing = await db.supplier.findFirst({ where: { type: "ALIEXPRESS", deletedAt: null }, orderBy: { createdAt: "asc" } });
  if (existing) return { supplier: existing, created: false };
  const rule = await referenceMarginRule();
  const supplier = await db.supplier.create({
    data: {
      name: "AliExpress (entrepôts UE)",
      type: "ALIEXPRESS",
      isEnabled: false,
      website: "https://www.aliexpress.com",
      shipsFromCountry: "ES",
      processingDaysMin: 1,
      processingDaysMax: 3,
      shippingDaysMin: 3,
      shippingDaysMax: 10,
      marginRuleType: rule?.type ?? "none",
      marginRuleValue: rule?.value ?? 0,
      notes: "Deuxième fournisseur (API AliExpress Dropshipping). Règle de marge recopiée de CJ : même moteur de prix. Seuls les articles expédiés depuis l'UE sont importés.",
    },
  });
  return { supplier, created: true };
}

/** Teste réellement la connexion : jeton valable puis lecture des catégories. */
export async function testAliExpressConnection() {
  const categories = await fetchAeCategories();
  const token = await aliexpressTokenInfo();
  return { account: token?.accountId ?? null, tokenExpiresAt: token?.accessTokenExpiresAt ?? null, categoryCount: categories.length };
}

export async function importAeCategories(supplierId: string) {
  await requireAeSupplier(supplierId);
  const cats = await fetchAeCategories();
  for (let i = 0; i < cats.length; i += 200) {
    await db.$transaction(
      cats.slice(i, i + 200).map((c) =>
        db.supplierCategoryMap.upsert({
          where: { supplierId_externalId: { supplierId, externalId: c.externalId } },
          create: { supplierId, externalId: c.externalId, name: c.name, level: c.level, parentExternalId: c.parentExternalId, path: c.path },
          update: { name: c.name, level: c.level, parentExternalId: c.parentExternalId, path: c.path },
        }),
      ),
    );
  }
  return { total: cats.length };
}

// ─────────── Évaluation d'une offre (moteur de marge commun) ───────────

export type AeFreightChoice = { feeCents: number; method: string; minDays: number | null; maxDays: number | null; from: string | null };

export type AeOfferResult =
  | { ok: true; variants: AeVariant[]; freight: AeFreightChoice; worstMarginCents: number; prices: Map<string, number> }
  | { ok: false; reason: string };

/** Contrôles purs (sans réseau) avant le calcul du transport. */
export function preCheckAeProduct(detail: AeProductDetail, settings: Pick<AliExpressSettings, "allowedShipFrom">): { ok: true; variants: AeVariant[] } | { ok: false; reason: string } {
  if (!detail.onSale) return { ok: false, reason: "produit non disponible à la vente" };
  if (!detail.images.some((u) => isAllowedImageUrl(u))) return { ok: false, reason: "aucune photo sur un domaine d'images autorisé" };
  const eu = variantsShippedFrom(detail.variants, new Set(settings.allowedShipFrom));
  if (!eu.length) return { ok: false, reason: "aucune variante expédiée depuis un entrepôt de l'UE" };
  const priced = eu.filter((v) => v.priceCents != null && v.priceCents > 0 && v.currency === "EUR");
  if (!priced.length) return { ok: false, reason: "aucun prix en euros communiqué par AliExpress" };
  if (!priced.some((v) => (v.stock ?? 0) > 0)) return { ok: false, reason: "rupture de stock dans les entrepôts UE" };
  return { ok: true, variants: priced };
}

/**
 * Transport vers la France : pour chaque entrepôt retenu, option la moins chère livrée dans le délai maximal.
 * Un entrepôt sans option dans le délai est écarté avec ses variantes. Le transport retenu est le plus cher
 * des entrepôts gardés (hypothèse prudente, comme la « variante la plus lourde » chez CJ).
 */
export async function aeFreightForFrance(productId: string, variants: AeVariant[], maxDays: number, quote = getAeFreight) {
  const groups = new Map<string, AeVariant[]>();
  for (const v of variants) groups.set(v.shipsFrom ?? "CN", [...(groups.get(v.shipsFrom ?? "CN") ?? []), v]);
  const kept: AeVariant[] = [];
  let worst: AeFreightChoice | null = null;
  for (const [, list] of groups) {
    const probe = list.find((v) => (v.stock ?? 0) > 0) ?? list[0]!;
    const option = pickFreight(await quote(productId, probe.skuId), maxDays);
    if (!option) continue;
    kept.push(...list);
    if (!worst || option.feeCents > worst.feeCents) worst = { feeCents: option.feeCents, method: option.company, minDays: option.minDays, maxDays: option.maxDays, from: option.from };
  }
  return worst ? { variants: kept, freight: worst } : null;
}

export async function evaluateAeOffer(detail: AeProductDetail, ctx: { settings: AliExpressSettings; rule: MarginRule; vatBps: number; quote?: typeof getAeFreight }): Promise<AeOfferResult> {
  const pre = preCheckAeProduct(detail, ctx.settings);
  if (!pre.ok) return pre;
  const f = await aeFreightForFrance(detail.productId, pre.variants, ctx.settings.maxDeliveryDays, ctx.quote);
  if (!f) return { ok: false, reason: `aucune livraison vers la France en ${ctx.settings.maxDeliveryDays} jours maximum` };
  const offer = evaluateSupplierOffer({ variantCostsCents: f.variants.map((v) => v.priceCents!), freightCents: f.freight.feeCents, rule: ctx.rule, vatBps: ctx.vatBps });
  if (!offer.ok) return { ok: false, reason: offer.reason };
  const prices = new Map(f.variants.map((v, i) => [v.skuId, offer.lines[i]!.priceCents]));
  return { ok: true, variants: f.variants, freight: f.freight, worstMarginCents: offer.worst.marginCents, prices };
}

// ─────────── Import ───────────

export type AeImportOutcome =
  | { productId: string; status: "imported"; shopProductId: string; name: string; variants: number; priceCents: number; freightCents: number; worstMarginCents: number }
  | { productId: string; status: "skipped"; reason: string };

/**
 * Importe un produit AliExpress comme BROUILLON (jamais publié automatiquement), étiqueté « ae-a-traduire » :
 * photos, description, variantes UE, références (product_id / sku_id / sku_attr), coûts en euros, prix
 * conseillés par le moteur commun, transport daté. Doublons refusés (même produit, ou produit très proche déjà
 * vendu via un autre fournisseur).
 */
export async function importAliExpressProduct(supplierId: string, aeProductId: string, opts: { actorId?: string; categoryId?: string | null; dupIndex?: DuplicateIndex; fetchProduct?: typeof getAeProduct; quote?: typeof getAeFreight } = {}): Promise<AeImportOutcome> {
  const supplier = await requireAeSupplier(supplierId);
  if (!supplier.isEnabled) throw new AppError("Fournisseur AliExpress désactivé : activez-le dans sa fiche avant d'importer.");
  const already = await db.supplierProduct.findFirst({ where: { supplierId, externalProductId: aeProductId, productId: { not: null } }, select: { productId: true } });
  if (already) return { productId: aeProductId, status: "skipped", reason: "déjà importé" };

  const [settings, tax, rule] = await Promise.all([getSetting("aliexpress"), getSetting("tax"), marginRuleFor(supplier)]);
  if (rule.type === "none") throw new AppError("Aucune règle de marge (ni sur AliExpress, ni sur CJ) : import impossible sans prix calculé.");
  const vat = applicableVatBps(tax.defaultVatRateBps, tax.vatMode);

  const detail = await (opts.fetchProduct ?? getAeProduct)(aeProductId);
  const dupIndex = opts.dupIndex ?? (await loadDuplicateIndex());
  const dup = findProbableDuplicate(detail.title, dupIndex);
  if (dup) return { productId: aeProductId, status: "skipped", reason: `doublon probable de « ${dup.name} »` };

  const offer = await evaluateAeOffer(detail, { settings, rule, vatBps: vat, quote: opts.quote });
  if (!offer.ok) return { productId: aeProductId, status: "skipped", reason: offer.reason };

  const variants = offer.variants;
  const productCost = Math.min(...variants.map((v) => v.priceCents!));
  const productPrice = priceFromMarginRule(productCost, rule, vat)!;
  const categoryId = opts.categoryId ?? (await resolveShopCategory(supplierId, detail.categoryId));
  const multi = variants.length > 1;
  const totalStock = variants.reduce((sum, v) => sum + Math.max(0, v.stock ?? 0), 0);
  const name = detail.title.slice(0, 180) || `Produit AliExpress ${aeProductId}`;
  const slug = await uniqueSlug(name);
  const processingMin = supplier.processingDaysMin ?? 1;
  const processingMax = supplier.processingDaysMax ?? 3;

  const product = await db.$transaction(async (tx) => {
    const p = await tx.product.create({
      data: {
        name,
        slug,
        sku: `${AE_SKU_PREFIX}${aeProductId}`.slice(0, 64),
        description: cjDescriptionToText(detail.descriptionHtml),
        status: "DRAFT",
        tags: [AE_TRANSLATE_TAG],
        primaryCategoryId: categoryId,
        costPriceCents: productCost,
        priceCents: productPrice,
        vatRateBps: tax.defaultVatRateBps,
        availability: availabilityFromStock(totalStock),
        trackInventory: false, // stock tenu par AliExpress, recopié par la synchronisation
        weightGrams: detail.weightGrams,
        leadTimeMinDays: offer.freight.minDays != null ? processingMin + offer.freight.minDays : null,
        leadTimeMaxDays: offer.freight.maxDays != null ? processingMax + offer.freight.maxDays : null,
        supplierId,
        supplierReference: aeProductId,
        images: { create: detail.images.filter((u) => isAllowedImageUrl(u)).slice(0, 10).map((url, i) => ({ url, alt: name, position: i })) },
        ...(categoryId ? { categories: { create: { categoryId } } } : {}),
      },
    });
    await tx.priceHistory.create({ data: { productId: p.id, field: "priceCents", oldValueCents: null, newValueCents: productPrice, source: "aliexpress_import", reason: `Import AliExpress ${aeProductId}`, changedById: opts.actorId } });
    const ref = (v: AeVariant) => ({
      supplierId, productId: p.id, externalSku: `${aeProductId}:${v.skuId}`, externalId: v.skuId, externalProductId: aeProductId,
      costPriceCents: v.priceCents, currency: "EUR", availability: availabilityFromStock(v.stock), stockQuantity: v.stock,
      rawData: { skuAttr: v.skuAttr, shipsFrom: v.shipsFrom, options: v.options } as Prisma.InputJsonValue,
      lastSyncedAt: new Date(), freightCents: offer.freight.feeCents, freightMethod: offer.freight.method, freightCheckedAt: new Date(),
    });
    if (!multi) {
      await tx.supplierProduct.create({ data: { ...ref(variants[0]!), title: name } });
    } else {
      for (const [i, v] of variants.entries()) {
        const price = offer.prices.get(v.skuId) ?? productPrice;
        const pv = await tx.productVariant.create({
          data: {
            productId: p.id,
            sku: `${AE_SKU_PREFIX}${aeProductId}-${v.skuId}`.slice(0, 64),
            name: v.name,
            options: v.options,
            priceCents: price !== productPrice ? price : null,
            costPriceCents: v.priceCents,
            availability: availabilityFromStock(v.stock),
            position: i,
          },
        });
        await tx.supplierProduct.create({ data: { ...ref(v), variantId: pv.id, title: `${name} — ${v.name}` } });
      }
    }
    return p;
  }, { timeout: 30_000 });
  dupIndex.push({ id: product.id, name, tokens: undefined });
  return { productId: aeProductId, status: "imported", shopProductId: product.id, name, variants: multi ? variants.length : 0, priceCents: productPrice, freightCents: offer.freight.feeCents, worstMarginCents: offer.worstMarginCents };
}
