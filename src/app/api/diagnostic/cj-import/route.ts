import { createHash, timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit } from "@/modules/audit/service";
import { getSetting, launchChecklist, setSetting } from "@/modules/settings/service";
import { importCjCategories } from "@/modules/suppliers/cj";
import { applyCjCategorySuggestions } from "@/modules/suppliers/cj-category-suggestions";
import { importCuratedEntry, recheckCjProduct, relabelVariants, type CuratedOutcome, type MarginCheck } from "@/modules/suppliers/cj-curated-import";
import { CJ_SELECTION } from "@/modules/suppliers/cj-selection";
import { uniqueSlug } from "@/modules/suppliers/cj-import";
import { slugify } from "@/lib/utils";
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

/** Dernier résultat d'import journalisé pour chaque produit CJ de la sélection. */
async function curatedOutcomes(supplierId: string) {
  const logs = await db.auditLog.findMany({ where: { action: "supplier.cj_curated_item", entityType: "Supplier", entityId: supplierId }, orderBy: { createdAt: "asc" }, select: { changes: true } });
  const map = new Map<string, CuratedOutcome>();
  for (const l of logs) {
    const o = l.changes as CuratedOutcome | null;
    if (o?.pid) map.set(o.pid, o);
  }
  return map;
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
      // Lance le traitement en arrière-plan (after) : la réponse part tout de suite, le travail continue
      // jusqu'à la limite de la fonction. Un seul traitement à la fois (verrou journalisé de 290 s).
      const running = await db.auditLog.findFirst({ where: { action: "supplier.cj_curated_run", entityId: supplier.id, createdAt: { gt: new Date(Date.now() - 290_000) } } });
      if (running) return NextResponse.json({ ok: false, error: "Un import est déjà en cours.", since: running.createdAt });
      const done = await curatedOutcomes(supplier.id);
      // retry=margin : réévalue les produits écartés pour marge (ex. après création d'un tarif de livraison).
      const retryMargin = params.get("retry") === "margin";
      const pending = CJ_SELECTION.filter((e) => {
        const o = done.get(e.pid);
        if (!o || o.status === "error") return true;
        return retryMargin && o.status === "skipped" && o.reason.startsWith("marge insuffisante");
      });
      await audit({ action: "supplier.cj_curated_run", entityType: "Supplier", entityId: supplier.id, changes: { pending: pending.length } });
      const budgetMs = Math.min(Math.max(10, Number(params.get("budget") ?? 260) || 260), 270) * 1000;
      const supplierId = supplier.id;
      after(async () => {
        const started = Date.now();
        for (const entry of pending) {
          if (Date.now() - started > budgetMs) break;
          let r: CuratedOutcome;
          try {
            r = await importCuratedEntry(supplierId, entry);
          } catch (e) {
            r = { pid: entry.pid, status: "error", reason: (e as Error).message.slice(0, 200) };
          }
          await audit({ action: "supplier.cj_curated_item", entityType: "Supplier", entityId: supplierId, changes: { ...r, category: entry.category, name: entry.name } });
        }
      });
      return NextResponse.json({ ok: true, started: true, pending: pending.length });
    }

    if (action === "shipping-active") {
      // Active ou suspend le tarif France (suspendu = paiement impossible, tant que les contrôles ne sont pas validés).
      const active = params.get("value") === "1";
      const r = await db.shippingRate.updateMany({ where: { countries: { has: "FR" }, name: "Livraison standard suivie (France)" }, data: { isActive: active } });
      await audit({ action: "shipping_rate.toggle", entityType: "ShippingRate", changes: { active, count: r.count } });
      return NextResponse.json({ ok: true, active, updated: r.count });
    }

    if (action === "shipping") {
      // Crée le tarif de livraison France choisi par Brian (aucun tarif actif n'existait). N'en crée pas un second.
      const existing = await db.shippingRate.findFirst({ where: { countries: { has: "FR" } } });
      if (existing) return NextResponse.json({ ok: false, error: "Un tarif France existe déjà.", existing });
      const price = Number(params.get("price"));
      const free = params.get("free") ? Number(params.get("free")) : null;
      const minDays = Number(params.get("min")), maxDays = Number(params.get("max"));
      if (!Number.isInteger(price) || price < 0 || (free != null && !Number.isInteger(free)) || !Number.isInteger(minDays) || !Number.isInteger(maxDays))
        return NextResponse.json({ ok: false, error: "Paramètres price, free, min, max invalides." });
      const rate = await db.shippingRate.create({ data: { name: "Livraison standard suivie (France)", countries: ["FR"], priceCents: price, freeAboveCents: free, minDays, maxDays, isActive: true } });
      await audit({ action: "shipping_rate.create", entityType: "ShippingRate", entityId: rate.id, changes: { priceCents: price, freeAboveCents: free, minDays, maxDays } });
      return NextResponse.json({ ok: true, rate });
    }

    if (action === "recheck") {
      // Recontrôle marge / stock / prix de tous les produits CJ avec les données CJ du moment (en arrière-plan).
      // Un produit publié qui ne passe plus est repassé en brouillon ; le prix suit désormais le coût CJ (×2,5).
      const running = await db.auditLog.findFirst({ where: { action: "supplier.cj_curated_run", entityId: supplier.id, createdAt: { gt: new Date(Date.now() - 290_000) } } });
      if (running) return NextResponse.json({ ok: false, error: "Un traitement est déjà en cours.", since: running.createdAt });
      await db.supplier.update({ where: { id: supplier.id }, data: { autoApplyMargin: true } });
      const since = new Date(Date.now() - 6 * 3600_000);
      const recent = await db.auditLog.findMany({ where: { action: "supplier.cj_margin_check", entityId: supplier.id, createdAt: { gt: since } }, select: { changes: true } });
      const done = new Set(recent.map((r) => (r.changes as { productId?: string } | null)?.productId).filter(Boolean));
      const todo = await db.product.findMany({ where: { supplierId: supplier.id, deletedAt: null, id: { notIn: [...done] as string[] } }, select: { id: true, status: true }, orderBy: { createdAt: "asc" } });
      await audit({ action: "supplier.cj_curated_run", entityType: "Supplier", entityId: supplier.id, changes: { recheck: todo.length } });
      const supplierId = supplier.id;
      after(async () => {
        const started = Date.now();
        for (const p of todo) {
          if (Date.now() - started > 250_000) break;
          let r: MarginCheck;
          try {
            r = await recheckCjProduct(p.id);
          } catch (e) {
            await audit({ action: "supplier.cj_margin_check_error", entityType: "Supplier", entityId: supplierId, changes: { productId: p.id, error: (e as Error).message.slice(0, 200) } });
            continue;
          }
          let unpublished = false;
          if (r.status === "blocked" && p.status === "PUBLISHED") {
            await bulkUpdateProducts([p.id], "unpublish", null);
            unpublished = true;
          }
          await audit({ action: "supplier.cj_margin_check", entityType: "Supplier", entityId: supplierId, changes: { ...r, wasPublished: p.status === "PUBLISHED", unpublished } });
        }
      });
      return NextResponse.json({ ok: true, started: true, todo: todo.length });
    }

    if (action === "checks") {
      const rows = await db.auditLog.findMany({ where: { action: { in: ["supplier.cj_margin_check", "supplier.cj_margin_check_error"] }, entityId: supplier.id, createdAt: { gt: new Date(Date.now() - 6 * 3600_000) } }, orderBy: { createdAt: "asc" }, select: { changes: true } });
      const lines = rows.map((r) => {
        const c = r.changes as Record<string, unknown>;
        if (c.error) return `ERR|${c.productId}|${c.error}`;
        return c.status === "ok"
          ? `OK|${c.name}|marge ${c.worstMarginCents}|transport ${c.freightCents}|${c.sellable} var.`
          : `BLOCK|${c.name}|${c.reason}|${c.unpublished ? "dépublié" : c.wasPublished ? "publié" : "brouillon"}`;
      });
      return NextResponse.json({ ok: true, count: lines.length, lines });
    }

    if (action === "readiness") {
      const [tax, rates, launch, published, drafts, sup, coupons, promotions, onSale] = await Promise.all([
        getSetting("tax"),
        db.shippingRate.findMany({ where: { isActive: true }, select: { name: true, priceCents: true, freeAboveCents: true, countries: true, minDays: true, maxDays: true } }),
        launchChecklist(),
        db.product.count({ where: { status: "PUBLISHED", deletedAt: null } }),
        db.product.count({ where: { status: "DRAFT", deletedAt: null } }),
        db.supplier.findUniqueOrThrow({ where: { id: supplier.id }, select: { autoApplyMargin: true, marginRuleType: true, marginRuleValue: true } }),
        db.coupon.findMany({ where: { isActive: true, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] }, select: { code: true, type: true, value: true } }),
        db.promotion.count({ where: { isActive: true, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] } }),
        db.product.count({ where: { status: "PUBLISHED", deletedAt: null, salePriceCents: { not: null } } }),
      ]);
      return NextResponse.json({ ok: true, tax, rates, launch, published, drafts, supplier: sup, coupons, promotions, onSale, orderMode: (await getSetting("cj")).orderMode });
    }

    if (action === "hold") {
      // Repasse en brouillon les produits publiés que la sélection marque « hold » (motif journalisé).
      const held = CJ_SELECTION.filter((e) => e.hold);
      const rows = await db.product.findMany({ where: { supplierId: supplier.id, status: "PUBLISHED", supplierReference: { in: held.map((e) => e.pid) } }, select: { id: true, name: true, supplierReference: true } });
      const r = rows.length ? await bulkUpdateProducts(rows.map((p) => p.id), "unpublish", null) : { done: 0, refused: [] };
      await audit({ action: "supplier.cj_curated_hold", entityType: "Supplier", entityId: supplier.id, changes: { products: rows.map((p) => ({ name: p.name, reason: held.find((e) => e.pid === p.supplierReference)?.hold })) } });
      return NextResponse.json({ ok: true, unpublished: r.done, products: rows.map((p) => p.name) });
    }

    if (action === "audit") {
      // Contrôle des fiches : adresse, prix, délai, statut, variantes vendables, photos.
      const rows = await db.product.findMany({
        where: { supplierId: supplier.id, deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: { slug: true, status: true, priceCents: true, costPriceCents: true, leadTimeMinDays: true, leadTimeMaxDays: true, availability: true, primaryCategory: { select: { slug: true } }, _count: { select: { images: true } }, variants: { select: { availability: true } } },
      });
      return NextResponse.json({
        ok: true,
        lines: rows.map((p) => `${p.status[0]}|${p.primaryCategory?.slug}|${p.slug}|${p.priceCents}|${p.costPriceCents}|${p.leadTimeMinDays}-${p.leadTimeMaxDays}|${p.availability}|v${p.variants.filter((v) => v.availability !== "DISCONTINUED" && v.availability !== "OUT_OF_STOCK").length}/${p.variants.length}|i${p._count.images}`),
      });
    }

    if (action === "reslug") {
      // Adresse de page en français, tirée du nom français (produits de la sélection dont l'adresse vient encore du titre CJ anglais).
      const names = new Map(CJ_SELECTION.map((e) => [e.pid, e.name]));
      const rows = await db.product.findMany({ where: { supplierId: supplier.id, deletedAt: null }, select: { id: true, slug: true, supplierReference: true } });
      const changed: string[] = [];
      for (const p of rows) {
        const name = names.get(p.supplierReference ?? "");
        if (!name) continue;
        const target = slugify(name);
        if (!target || p.slug === target || p.slug.startsWith(`${target}-`)) continue;
        const slug = await uniqueSlug(name);
        await db.product.update({ where: { id: p.id }, data: { slug } });
        changed.push(`${p.slug} → ${slug}`);
      }
      return NextResponse.json({ ok: true, changed: changed.length, sample: changed.slice(0, 5) });
    }

    if (action === "relabel") {
      const products = await db.product.findMany({ where: { supplierId: supplier.id, deletedAt: null }, select: { id: true } });
      let changed = 0;
      for (const p of products) changed += await relabelVariants(p.id);
      return NextResponse.json({ ok: true, products: products.length, changed });
    }

    if (action === "texts") {
      // Textes CJ réels (anglais) des produits importés, pour rédiger les fiches françaises sans rien inventer.
      const offset = Math.max(0, Number(params.get("offset") ?? 0) || 0);
      const limit = Math.min(Math.max(1, Number(params.get("limit") ?? 10) || 10), 25);
      const max = Math.min(Math.max(100, Number(params.get("chars") ?? 900) || 900), 3000);
      const rows = await db.product.findMany({
        where: { supplierId: supplier.id, deletedAt: null },
        orderBy: { createdAt: "asc" },
        skip: offset,
        take: limit,
        select: { supplierReference: true, name: true, description: true, priceCents: true, weightGrams: true, variants: { select: { name: true, options: true }, take: 12 } },
      });
      return NextResponse.json({
        ok: true,
        items: rows.map((p) => ({ pid: p.supplierReference, name: p.name, price: p.priceCents, g: p.weightGrams, variants: p.variants.map((v) => v.name), options: p.variants[0]?.options ?? null, text: (p.description ?? "").replace(/\s+/g, " ").slice(0, max) })),
      });
    }

    if (action === "log") {
      const done = await curatedOutcomes(supplier.id);
      const lines = CJ_SELECTION.map((e) => {
        const o = done.get(e.pid);
        if (!o) return null;
        if (o.status === "imported") return `${e.category}|${e.pid}|imported|${o.priceCents}|${o.costCents}|${o.freightCents}|${o.marginCents}|${o.variants}|${o.images}`;
        return `${e.category}|${e.pid}|${o.status}|${o.reason}`;
      });
      return NextResponse.json({ ok: true, pending: lines.filter((l) => l === null).length, lines: lines.filter(Boolean) });
    }

    if (action === "publish") {
      // Publie uniquement les produits de la sélection, importés, décrits en français, en stock,
      // avec photo, catégorie et prix valides (contrôles de bulkUpdateProducts). Les autres restent en brouillon.
      const described = new Map(CJ_SELECTION.filter((e) => e.description).map((e) => [e.pid, e]));
      const drafts = await db.product.findMany({
        where: { supplierId: supplier.id, supplierReference: { in: [...described.keys()] }, status: "DRAFT", deletedAt: null },
        select: { id: true, supplierReference: true, availability: true, name: true, variants: { select: { availability: true } } },
      });
      const blocked: { name: string; reason: string }[] = [];
      const ids: string[] = [];
      for (const p of drafts) {
        const entry = described.get(p.supplierReference ?? "");
        const sellable = (a: string) => a !== "OUT_OF_STOCK" && a !== "DISCONTINUED";
        if (!sellable(p.availability)) blocked.push({ name: p.name, reason: "indisponible chez CJ" });
        else if (p.variants.length > 0 && !p.variants.some((v) => sellable(v.availability))) blocked.push({ name: p.name, reason: "aucune variante vendable en France (prises non européennes ou rupture)" });
        else if (entry?.hold) blocked.push({ name: p.name, reason: entry.hold });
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
