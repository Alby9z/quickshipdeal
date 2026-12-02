import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { makeProduct, makeStaff, resetDb } from "./helpers";
import { applyRevision, computeRevisionRows, createRevision, rollbackRevision } from "@/modules/pricing/revision-service";
import { setSetting, getSetting } from "@/modules/settings/service";
import { breakdown } from "@/modules/pricing/revision";

beforeEach(resetDb);

const freight = (productId: string, freightCents: number) =>
  db.auditLog.create({ data: { action: "supplier.cj_discovery_item", entityType: "Supplier", entityId: "s", changes: { status: "imported", productId, freightCents } } });

async function standardVat() {
  const tax = await getSetting("tax");
  await setSetting("tax", { ...tax, vatMode: "STANDARD", defaultVatRateBps: 2000 });
}

describe("révision des prix", () => {
  it("calcule le prix proposé, signale les coûts manquants et ne modifie aucun prix", async () => {
    const a = await makeProduct({ priceCents: 2490, costPriceCents: 800 });
    const noFreight = await makeProduct({ priceCents: 1990, costPriceCents: 600 });
    const noCost = await makeProduct({ priceCents: 1990, costPriceCents: 0 });
    await freight(a.id, 450);
    await freight(noCost.id, 300);

    const rows = await computeRevisionRows({ markupBps: 1500, vatBps: 2000 });
    const row = rows.find((r) => r.productId === a.id)!;
    expect(row.proposedPriceCents).toBeLessThan(2490);
    expect(row.proposed!.markupBps).toBeGreaterThanOrEqual(1500);
    expect(row.current!.netMarginCents).toBe(breakdown(2490, 800, 450, { vatBps: 2000 }).netMarginCents);
    expect(rows.find((r) => r.productId === noFreight.id)).toMatchObject({ proposedPriceCents: null, reliability: "faible" });
    expect(rows.find((r) => r.productId === noCost.id)!.issues).toContain("Prix d'achat CJ inconnu");

    const { revision } = await createRevision({ markupBps: 1500, vatBps: 2000 });
    const lines = await db.priceRevisionLine.findMany({ where: { revisionId: revision.id } });
    expect(lines).toHaveLength(3);
    expect(lines.find((l) => l.productId === noFreight.id)!.selected).toBe(false);
    expect((await db.product.findUniqueOrThrow({ where: { id: a.id } })).priceCents).toBe(2490);
  });

  it("refuse d'appliquer tant que le régime de TVA n'est pas réglé", async () => {
    const a = await makeProduct({ priceCents: 2490, costPriceCents: 800 });
    await freight(a.id, 450);
    const staff = await makeStaff();
    const { revision } = await createRevision({ markupBps: 1500, vatBps: 2000 });
    await expect(applyRevision(revision.id, staff.id)).rejects.toThrow(/TVA/);
    expect((await db.product.findUniqueOrThrow({ where: { id: a.id } })).priceCents).toBe(2490);
  });

  it("applique les prix validés, variantes comprises, garde l'historique et permet le retour arrière", async () => {
    await standardVat();
    const staff = await makeStaff();
    const supplier = await db.supplier.create({ data: { name: "CJ", type: "CJDROPSHIPPING", autoApplyMargin: true } });
    const a = await makeProduct({ priceCents: 2490, costPriceCents: 800, supplierId: supplier.id });
    await db.product.update({ where: { id: a.id }, data: { salePriceCents: 2290 } });
    const big = await db.productVariant.create({ data: { productId: a.id, sku: `V-BIG-${Date.now()}`, name: "XL", costPriceCents: 1200, priceCents: 3290 } });
    const same = await db.productVariant.create({ data: { productId: a.id, sku: `V-S-${Date.now()}`, name: "S", costPriceCents: 800 } });
    const changed = await makeProduct({ priceCents: 2990, costPriceCents: 900 });
    await freight(a.id, 450);
    await freight(changed.id, 450);

    const { revision } = await createRevision({ markupBps: 1500, vatBps: 2000 });
    // Le prix de ce produit change entre la proposition et la validation : il doit être ignoré.
    await db.product.update({ where: { id: changed.id }, data: { priceCents: 2790 } });

    const res = await applyRevision(revision.id, staff.id);
    expect(res.skipped.join()).toMatch(/modifié/);
    expect(res.autoMarginDisabled).toEqual(["CJ"]);

    const after = await db.product.findUniqueOrThrow({ where: { id: a.id }, include: { variants: true } });
    const line = await db.priceRevisionLine.findFirstOrThrow({ where: { revisionId: revision.id, productId: a.id, variantId: null } });
    expect(after.priceCents).toBe(line.proposedPriceCents);
    expect(after.salePriceCents).toBeNull(); // promo devenue supérieure au nouveau prix : retirée, pas de fausse réduction
    expect(after.variants.find((v) => v.id === same.id)!.priceCents).toBeNull(); // même coût : hérite du prix produit
    const xl = after.variants.find((v) => v.id === big.id)!.priceCents!;
    expect(breakdown(xl, 1200, 450, { vatBps: 2000 }).markupBps).toBeGreaterThanOrEqual(1500);
    expect((await db.product.findUniqueOrThrow({ where: { id: changed.id } })).priceCents).toBe(2790);
    expect(await db.priceHistory.count({ where: { source: "price_revision" } })).toBeGreaterThanOrEqual(3);
    expect((await db.supplier.findUniqueOrThrow({ where: { id: supplier.id } })).autoApplyMargin).toBe(false);

    await expect(applyRevision(revision.id, staff.id)).rejects.toThrow(/déjà/);

    const rb = await rollbackRevision(revision.id, staff.id);
    expect(rb.restored).toBeGreaterThanOrEqual(2);
    const restored = await db.product.findUniqueOrThrow({ where: { id: a.id }, include: { variants: true } });
    expect(restored.priceCents).toBe(2490);
    expect(restored.variants.find((v) => v.id === big.id)!.priceCents).toBe(3290);
    expect((await db.priceRevision.findUniqueOrThrow({ where: { id: revision.id } })).status).toBe("rolled_back");
  });
});

describe("seuil de livraison gratuite", () => {
  it("signale les prix proposés au-dessus du seuil, même si un autre tarif moins cher existe", async () => {
    const a = await makeProduct({ priceCents: 6990, costPriceCents: 3000 });
    await freight(a.id, 600);
    await db.shippingRate.create({ data: { name: "Point relais", priceCents: 390, countries: ["FR"], minDays: 6, maxDays: 12 } });
    await db.shippingRate.create({ data: { name: "Colissimo", priceCents: 490, freeAboveCents: 4900, countries: ["FR"], minDays: 5, maxDays: 10 } });
    const row = (await computeRevisionRows({ markupBps: 1500, vatBps: 2000 })).find((r) => r.productId === a.id)!;
    expect(row.proposedPriceCents!).toBeGreaterThanOrEqual(4900);
    expect(row.freeShippingAtProposed).toBe(true);
    expect(row.proposed!.netMarginCents).toBeGreaterThan(0); // livraison offerte : l'article couvre seul son transport CJ
  });
});
