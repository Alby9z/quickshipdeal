import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit } from "@/modules/audit/service";
import { getSetting, setSetting } from "@/modules/settings/service";
import { importCjCategories } from "@/modules/suppliers/cj";
import { applyCjCategorySuggestions } from "@/modules/suppliers/cj-category-suggestions";
import { importCuratedBatch } from "@/modules/suppliers/cj-curated-import";
import { CJ_SELECTION } from "@/modules/suppliers/cj-selection";
import { bulkUpdateProducts } from "@/modules/products/service";

/**
 * Opérations d'alimentation du catalogue CJ, autorisées par l'exploitant le 01/12/2026.
 * Uniquement sur les déploiements Preview (protégés par l'authentification Vercel) ET avec une clé
 * dont seule l'empreinte SHA-256 figure ici. Aucune commande, aucun paiement, aucun appel CJ en écriture :
 * lecture du catalogue CJ, puis écriture des produits dans la base de la boutique.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const KEY_SHA256 = "b82baf00db518c5fb2319d4f021f85232d8636dc8c437cca0dd8e6675e047ded";
const MARGIN_PERCENT_BPS = 15_000; // +150 % → prix de vente = coût × 2,5 (décision de l'exploitant)
const USD_TO_EUR = 0.92; // taux fixé par l'exploitant le 01/12/2026

function authorized(key: string | null) {
  if (!key) return false;
  const a = createHash("sha256").update(key).digest();
  const b = Buffer.from(KEY_SHA256, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

async function cjSupplier() {
  return db.supplier.findFirst({ where: { type: "CJDROPSHIPPING", deletedAt: null }, orderBy: { createdAt: "asc" } });
}

export async function GET(req: Request) {
  if (process.env.VERCEL_ENV !== "preview") return new NextResponse("Not found", { status: 404 });
  const params = new URL(req.url).searchParams;
  if (!authorized(params.get("key"))) return new NextResponse("Not found", { status: 404 });
  const action = params.get("action") ?? "status";
  let supplier = await cjSupplier();
  if (!supplier && action === "setup") {
    // Crée la fiche fournisseur CJ (aucun secret en base ; la clé API reste dans les variables d'environnement).
    // La transmission des commandes reste coupée par le réglage cj.orderMode = "off".
    supplier = await db.supplier.create({
      data: { name: "CJdropshipping", type: "CJDROPSHIPPING", isEnabled: true, website: "https://cjdropshipping.com", shipsFromCountry: "CN", processingDaysMin: 1, processingDaysMax: 3, marginRuleType: "percent", marginRuleValue: MARGIN_PERCENT_BPS, notes: "Fiche créée pour l'import contrôlé du catalogue CJ (01/12/2026)." },
    });
    await audit({ action: "supplier.create", entityType: "Supplier", entityId: supplier.id, changes: { name: supplier.name, type: supplier.type, isEnabled: true } });
  }
  if (!supplier) return NextResponse.json({ ok: false, error: "Aucun fournisseur CJdropshipping actif." });

  try {
    if (action === "setup") {
      const before = { marginRuleType: supplier.marginRuleType, marginRuleValue: supplier.marginRuleValue };
      await db.supplier.update({ where: { id: supplier.id }, data: { marginRuleType: "percent", marginRuleValue: MARGIN_PERCENT_BPS } });
      const cj = await getSetting("cj");
      await setSetting("cj", { ...cj, usdToEurRate: USD_TO_EUR, rateUpdatedAt: new Date().toISOString() });
      const cats = await importCjCategories(supplier.id);
      const mapping = await applyCjCategorySuggestions(supplier.id);
      await audit({ action: "supplier.cj_catalogue_setup", entityType: "Supplier", entityId: supplier.id, changes: { before, margin: MARGIN_PERCENT_BPS, usdToEurRate: USD_TO_EUR, cats, mapping } });
      const [tax, rates] = await Promise.all([getSetting("tax"), db.shippingRate.findMany({ where: { isActive: true }, select: { name: true, priceCents: true, freeAboveCents: true, countries: true, minDays: true, maxDays: true } })]);
      return NextResponse.json({ ok: true, supplier: { id: supplier.id, name: supplier.name, processing: [supplier.processingDaysMin, supplier.processingDaysMax] }, before, orderMode: cj.orderMode, cats, mapping, tax, rates });
    }

    if (action === "import") {
      const offset = Math.max(0, Number(params.get("offset") ?? 0) || 0);
      const limit = Math.min(Math.max(1, Number(params.get("limit") ?? 15) || 15), 25);
      const r = await importCuratedBatch(supplier.id, offset, limit);
      await audit({ action: "supplier.cj_curated_import", entityType: "Supplier", entityId: supplier.id, changes: { offset, limit, results: r.results.map((x) => ({ pid: x.pid, status: x.status })) } });
      return NextResponse.json({ ok: true, ...r });
    }

    if (action === "publish") {
      // Publie uniquement les produits de la sélection, importés, décrits en français, en stock,
      // avec photo, catégorie et prix valides (contrôles de bulkUpdateProducts). Les autres restent en brouillon.
      const described = new Map(CJ_SELECTION.filter((e) => e.description).map((e) => [e.pid, e]));
      const drafts = await db.product.findMany({
        where: { supplierId: supplier.id, supplierReference: { in: [...described.keys()] }, status: "DRAFT", deletedAt: null },
        select: { id: true, supplierReference: true, availability: true, name: true },
      });
      const blocked: { name: string; reason: string }[] = [];
      const ids: string[] = [];
      for (const p of drafts) {
        const entry = described.get(p.supplierReference ?? "");
        if (p.availability === "OUT_OF_STOCK" || p.availability === "DISCONTINUED") blocked.push({ name: p.name, reason: "indisponible chez CJ" });
        // Jouets et articles bébé : marquage CE obligatoire dans l'UE, non attesté par l'API CJ → brouillon.
        else if (entry?.category.startsWith("enfants-")) blocked.push({ name: p.name, reason: "marquage CE à vérifier avant publication (jouets et articles bébé)" });
        else ids.push(p.id);
      }
      const r = ids.length ? await bulkUpdateProducts(ids, "publish", null) : { done: 0, refused: [] };
      return NextResponse.json({ ok: true, published: r.done, refused: [...blocked, ...r.refused] });
    }

    if (action === "describe") {
      // Nom, accroche et description en français (rédigés à partir des données CJ), appliqués aux brouillons.
      let updated = 0;
      for (const e of CJ_SELECTION.filter((x) => x.description)) {
        const r = await db.product.updateMany({ where: { supplierId: supplier.id, supplierReference: e.pid, deletedAt: null }, data: { name: e.name, shortDescription: e.short ?? null, description: e.description } });
        updated += r.count;
      }
      return NextResponse.json({ ok: true, updated });
    }

    // status : état réel en base, par sous-catégorie
    const products = await db.product.findMany({
      where: { supplierId: supplier.id, deletedAt: null },
      select: { status: true, availability: true, primaryCategory: { select: { slug: true, parent: { select: { slug: true } } } } },
    });
    const byCat: Record<string, { draft: number; published: number }> = {};
    for (const p of products) {
      const k = p.primaryCategory ? `${p.primaryCategory.parent?.slug ?? "-"} › ${p.primaryCategory.slug}` : "(sans catégorie)";
      byCat[k] ??= { draft: 0, published: 0 };
      byCat[k][p.status === "PUBLISHED" ? "published" : "draft"]++;
    }
    const s = await db.supplier.findUniqueOrThrow({ where: { id: supplier.id }, select: { marginRuleType: true, marginRuleValue: true } });
    return NextResponse.json({ ok: true, total: products.length, selection: CJ_SELECTION.length, margin: s, cj: await getSetting("cj"), byCat });
  } catch (e) {
    return NextResponse.json({ ok: false, action, error: (e as Error).message.slice(0, 300) });
  }
}
