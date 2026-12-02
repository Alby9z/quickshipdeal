import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { makeProduct, makeStaff, resetDb } from "./helpers";
import { applyRevision, createRevision, editLinePrice, engineToMaster, previewRevision, rollbackRevision, runPricingEngine, setCategorySelection } from "@/modules/pricing/revision-service";
import { masterCsv, masterSummary, MASTER_HEAD } from "@/modules/pricing/master-export";
import { setSetting, getSetting } from "@/modules/settings/service";
import { breakdown } from "@/modules/pricing/revision";

beforeEach(resetDb);

let supplierId = "";
async function cjSupplier() {
  if (!supplierId || !(await db.supplier.findUnique({ where: { id: supplierId } }))) supplierId = (await db.supplier.create({ data: { name: "CJ", type: "CJDROPSHIPPING" } })).id;
  return supplierId;
}
let n = 0;
/** Rattache un produit (ou une variante) à CJ, coût synchronisé il y a `days` jours. */
async function link(productId: string, opts: { variantId?: string; days?: number; freight?: number; method?: string } = {}) {
  n++;
  return db.supplierProduct.create({
    data: {
      supplierId: await cjSupplier(), productId, variantId: opts.variantId, externalSku: `CJ-${n}`, externalId: `vid-${n}`, externalProductId: `pid-${productId}`, stockQuantity: 50,
      lastSyncedAt: new Date(Date.now() - (opts.days ?? 0) * 86_400_000),
      ...(opts.freight != null ? { freightCents: opts.freight, freightMethod: opts.method ?? "CJPacket Ordinary", freightCheckedAt: new Date() } : {}),
    },
  });
}
const freightLog = (productId: string, freightCents: number) =>
  db.auditLog.create({ data: { action: "supplier.cj_discovery_item", entityType: "Supplier", entityId: "s", changes: { status: "imported", productId, freightCents } } });

async function standardVat() {
  const tax = await getSetting("tax");
  await setSetting("tax", { ...tax, vatMode: "STANDARD", defaultVatRateBps: 2000 });
}
const P = { markupBps: 1500, vatBps: 2000, altVatBps: 0 };

describe("moteur de prix", () => {
  it("calcule TVA 20 % et franchise, classe « à vérifier » sans tarifer, ne modifie aucun prix", async () => {
    const a = await makeProduct({ priceCents: 2490, costPriceCents: 800 });
    await link(a.id, { freight: 450 });
    const noFreight = await makeProduct({ priceCents: 1990, costPriceCents: 600 });
    await link(noFreight.id);
    const manual = await makeProduct({ priceCents: 1990, costPriceCents: 600 });
    await freightLog(manual.id, 300);
    const stale = await makeProduct({ priceCents: 1990, costPriceCents: 600 });
    await link(stale.id, { freight: 300, days: 40 });

    const { lines, inventory } = await runPricingEngine(P);
    const row = lines.find((l) => l.productId === a.id && !l.variantId)!;
    expect(row.reliability).toBe("fiable");
    expect(row.main.proposed!.markupBps).toBeGreaterThanOrEqual(1500);
    expect(row.main.current!.netMarginCents).toBe(breakdown(2490, 800, 450, { vatBps: 2000 }).netMarginCents);
    // Franchise : pas de TVA, donc prix proposé plus bas pour la même majoration.
    expect(row.alt!.proposedPriceCents!).toBeLessThan(row.main.proposedPriceCents!);
    expect(row.alt!.proposed!.markupBps).toBeGreaterThanOrEqual(1500);
    expect(row.freightMethod).toBe("CJPacket Ordinary");

    for (const id of [noFreight.id, manual.id, stale.id]) {
      const l = lines.find((x) => x.productId === id && !x.variantId)!;
      expect(l.reliability).toBe("a_verifier");
      expect(l.main.proposedPriceCents).toBeNull();
      expect(l.alt!.proposedPriceCents).toBeNull();
    }
    expect(lines.find((l) => l.productId === manual.id)!.issues).toContain("Aucune référence CJ rattachée");
    expect(lines.find((l) => l.productId === stale.id)!.issues.join()).toMatch(/plus de 14 jours/);
    expect(inventory).toMatchObject({ total: 4, published: 4, manual: 1, cjLinked: 3, noReliableCost: 3 });

    const { revision } = await createRevision({ markupBps: 1500, vatBps: 2000 });
    expect(revision.altVatBps).toBe(0);
    const saved = await db.priceRevisionLine.findMany({ where: { revisionId: revision.id } });
    expect(saved).toHaveLength(4);
    expect(saved.find((l) => l.productId === noFreight.id)!.selected).toBe(false);
    expect((await db.product.findUniqueOrThrow({ where: { id: a.id } })).priceCents).toBe(2490);
  });

  it("variantes : prix commun calculé sur la variante la plus chère, prix propre calculé à part", async () => {
    const p = await makeProduct({ priceCents: 2490, costPriceCents: 800 });
    const s = await db.productVariant.create({ data: { productId: p.id, sku: `S-${Date.now()}`, name: "S", costPriceCents: 800 } });
    const m = await db.productVariant.create({ data: { productId: p.id, sku: `M-${Date.now()}`, name: "M", costPriceCents: 1100 } });
    const xl = await db.productVariant.create({ data: { productId: p.id, sku: `XL-${Date.now()}`, name: "XL", costPriceCents: 1600, priceCents: 3990 } });
    await link(p.id, { variantId: s.id, freight: 450 });
    await link(p.id, { variantId: m.id });
    await link(p.id, { variantId: xl.id });

    const { lines } = await runPricingEngine(P);
    const prod = lines.find((l) => l.productId === p.id && !l.variantId)!;
    const lm = lines.find((l) => l.variantId === m.id)!;
    const ls = lines.find((l) => l.variantId === s.id)!;
    const lxl = lines.find((l) => l.variantId === xl.id)!;
    expect(prod.costCents).toBe(1100); // la plus chère des variantes au prix commun
    expect(ls.inheritsPrice && lm.inheritsPrice).toBe(true);
    expect(ls.main.proposedPriceCents).toBe(prod.main.proposedPriceCents);
    expect(lm.main.proposed!.markupBps).toBeGreaterThanOrEqual(1500); // aucune option à perte
    expect(lxl.inheritsPrice).toBe(false);
    expect(lxl.main.proposed!.markupBps).toBeGreaterThanOrEqual(1500);
    expect(lxl.cjVariantId).toMatch(/^vid-/);
    expect(lxl.stock).toBe(50);
  });

  it("tableau maître : identifiants, colonnes demandées et résumé cohérent", async () => {
    const a = await makeProduct({ priceCents: 2490, costPriceCents: 800 });
    await link(a.id, { freight: 450 });
    const { lines } = await runPricingEngine(P);
    const rows = lines.map(engineToMaster);
    const csv = masterCsv(rows, P);
    const [head, first] = csv.replace("﻿", "").split("\r\n");
    expect(head!.split(";")).toEqual(MASTER_HEAD);
    expect(first!.startsWith(`${a.id};;`)).toBe(true);
    expect(first).toContain("Franchise en base");
    for (const col of ["Identifiant variante", "Référence CJ produit (pid)", "Variation (€)", "Marge actuelle après coûts (€)", "Fiabilité", "Dernière synchro CJ", "Problèmes détectés"]) expect(MASTER_HEAD).toContain(col);
    expect(masterSummary(rows, P)).toMatchObject({ products: 1, priced: 1, toCheck: 0 });
  });
});

describe("révision : sélection, modification, application", () => {
  it("refuse d'appliquer tant que le régime de TVA n'est pas réglé", async () => {
    const a = await makeProduct({ priceCents: 2490, costPriceCents: 800 });
    await link(a.id, { freight: 450 });
    const staff = await makeStaff();
    const { revision } = await createRevision({ markupBps: 1500, vatBps: 2000 });
    await expect(applyRevision(revision.id, staff.id)).rejects.toThrow(/TVA/);
    expect((await db.product.findUniqueOrThrow({ where: { id: a.id } })).priceCents).toBe(2490);
  });

  it("modification manuelle : refusée à perte, appliquée au produit et à ses variantes au même prix", async () => {
    const staff = await makeStaff();
    const p = await makeProduct({ priceCents: 2490, costPriceCents: 800 });
    const v = await db.productVariant.create({ data: { productId: p.id, sku: `V-${Date.now()}`, name: "Grand", costPriceCents: 1200 } });
    await link(p.id, { variantId: v.id, freight: 450 });
    const { revision } = await createRevision({ markupBps: 1500, vatBps: 2000 });
    const line = await db.priceRevisionLine.findFirstOrThrow({ where: { revisionId: revision.id, productId: p.id, variantId: null } });
    // 15 € TTC : à perte pour la variante à 12 € de coût, qui suit le prix du produit.
    await expect(editLinePrice(revision.id, line.id, 1500, staff.id)).rejects.toThrow(/vente à perte/);
    await editLinePrice(revision.id, line.id, 3290, staff.id);
    const after = await db.priceRevisionLine.findMany({ where: { revisionId: revision.id, productId: p.id } });
    expect(after.every((l) => l.proposedPriceCents === 3290)).toBe(true);
    expect(after.find((l) => !l.variantId)!.computedPriceCents).toBe(line.computedPriceCents);
    const vl = after.find((l) => l.variantId)!;
    await expect(editLinePrice(revision.id, vl.id, 3490, staff.id)).rejects.toThrow(/suit le prix du produit/);
    const pv = await previewRevision(revision.id);
    expect(pv.changes.map((c) => c.proposedPriceCents)).toEqual([3290]);
  });

  it("sélection par catégorie, application, historique et retour arrière", async () => {
    await standardVat();
    const staff = await makeStaff();
    const cat = await db.category.create({ data: { name: "Maison", slug: `maison-${Date.now()}` } });
    const a = await makeProduct({ priceCents: 2490, costPriceCents: 800 });
    await db.product.update({ where: { id: a.id }, data: { salePriceCents: 2290, primaryCategoryId: cat.id } });
    const big = await db.productVariant.create({ data: { productId: a.id, sku: `V-BIG-${Date.now()}`, name: "XL", costPriceCents: 1200, priceCents: 3290 } });
    const same = await db.productVariant.create({ data: { productId: a.id, sku: `V-S-${Date.now()}`, name: "S", costPriceCents: 800 } });
    await link(a.id, { variantId: big.id, freight: 450 });
    await link(a.id, { variantId: same.id });
    const changed = await makeProduct({ priceCents: 2990, costPriceCents: 900 });
    await link(changed.id, { freight: 450 });

    const { revision } = await createRevision({ markupBps: 1500, vatBps: 2000 });
    await setCategorySelection(revision.id, "Maison", false);
    expect(await db.priceRevisionLine.count({ where: { revisionId: revision.id, productId: a.id, selected: true } })).toBe(0);
    await setCategorySelection(revision.id, "Maison", true);
    // Le prix de ce produit change entre la proposition et la validation : il doit être ignoré.
    await db.product.update({ where: { id: changed.id }, data: { priceCents: 2790 } });

    const res = await applyRevision(revision.id, staff.id);
    expect(res.skipped.join()).toMatch(/modifié/);
    const after = await db.product.findUniqueOrThrow({ where: { id: a.id }, include: { variants: true } });
    const line = await db.priceRevisionLine.findFirstOrThrow({ where: { revisionId: revision.id, productId: a.id, variantId: null } });
    expect(after.priceCents).toBe(line.proposedPriceCents);
    expect(after.salePriceCents).toBeNull(); // promo devenue supérieure au nouveau prix : retirée, pas de fausse réduction
    expect(after.variants.find((v) => v.id === same.id)!.priceCents).toBeNull(); // suit toujours le prix du produit
    const xl = after.variants.find((v) => v.id === big.id)!.priceCents!;
    expect(breakdown(xl, 1200, 450, { vatBps: 2000 }).markupBps).toBeGreaterThanOrEqual(1500);
    expect((await db.product.findUniqueOrThrow({ where: { id: changed.id } })).priceCents).toBe(2790);
    expect(await db.priceHistory.count({ where: { source: "price_revision" } })).toBeGreaterThanOrEqual(3);

    await expect(applyRevision(revision.id, staff.id)).rejects.toThrow(/déjà/);

    const rb = await rollbackRevision(revision.id, staff.id);
    expect(rb.restored).toBeGreaterThanOrEqual(2);
    const restored = await db.product.findUniqueOrThrow({ where: { id: a.id }, include: { variants: true } });
    expect(restored.priceCents).toBe(2490);
    expect(restored.variants.find((v) => v.id === big.id)!.priceCents).toBe(3290);
    expect((await db.priceRevision.findUniqueOrThrow({ where: { id: revision.id } })).status).toBe("rolled_back");
  });
});
