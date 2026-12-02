import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { makeProduct, resetDb } from "./helpers";
import { catalogAudit } from "@/modules/catalog/audit";

beforeEach(resetDb);

const keys = async () => Object.fromEntries((await catalogAudit()).issues.map((i) => [i.key, i]));

describe("audit du catalogue", () => {
  it("signale les fiches publiées incomplètes, trompeuses ou vendues à perte", async () => {
    const noImg = await makeProduct({ priceCents: 1990, costPriceCents: 500 });
    const fake = await makeProduct({ priceCents: 2990, costPriceCents: 800 });
    await db.product.update({ where: { id: fake.id }, data: { compareAtCents: 2990 } });
    const loss = await makeProduct({ priceCents: 1500, costPriceCents: 1000 });
    const vatOnly = await makeProduct({ priceCents: 1990, costPriceCents: 1300 });
    await db.auditLog.create({ data: { action: "supplier.cj_discovery_item", entityType: "Supplier", entityId: "s", changes: { status: "imported", productId: vatOnly.id, freightCents: 400 } } });
    await db.auditLog.create({ data: { action: "supplier.cj_discovery_item", entityType: "Supplier", entityId: "s", changes: { status: "imported", productId: loss.id, freightCents: 600 } } });
    await db.product.updateMany({ data: { status: "PUBLISHED", publishedAt: new Date() } });

    const k = await keys();
    expect(k.no_image!.examples).toContain(noImg.slug);
    expect(k.fake_compare_at!.examples).toEqual([fake.slug]);
    // TVA non configurée : rien n'est déduit, comme à l'import CJ ; le risque « TVA 20 % » est signalé à part.
    expect(k.loss_with_free_shipping!.examples).toEqual([loss.slug]);
    expect(k.loss_if_vat_standard!.examples.sort()).toEqual([loss.slug, vatOnly.slug].sort());
    expect(k.no_freight!.examples).toContain(noImg.slug);
  });

  it("ignore les brouillons et ne signale rien sur une fiche complète", async () => {
    const p = await makeProduct({ priceCents: 3990, costPriceCents: 800 });
    const draft = await makeProduct();
    await db.product.update({ where: { id: draft.id }, data: { status: "DRAFT", images: { create: [] } } }); // brouillon : jamais audité
    const cat = await db.category.create({ data: { name: "Cuisine", slug: "cuisine-audit" } });
    await db.product.update({
      where: { id: p.id },
      data: {
        status: "PUBLISHED", publishedAt: new Date(), primaryCategoryId: cat.id, shortDescription: "Résumé clair.",
        description: "Une description française complète qui détaille l'usage, les matériaux, les dimensions et l'entretien du produit. ".repeat(3),
        leadTimeMinDays: 8, leadTimeMaxDays: 15, euResponsiblePerson: "Importateur UE, adresse complète",
        images: { create: [{ url: "https://example.test/a.jpg", alt: "Vue de face" }, { url: "https://example.test/b.jpg", alt: "Vue de côté" }] },
      },
    });
    await db.auditLog.create({ data: { action: "supplier.cj_curated_item", entityType: "Supplier", entityId: "s", changes: { status: "imported", productId: p.id, freightCents: 300 } } });
    const a = await catalogAudit();
    expect(a.products).toMatchObject({ published: 1, draft: 1 });
    expect(a.issues.flatMap((i) => i.examples)).not.toContain(draft.slug);
    expect(a.issues.filter((i) => i.examples.includes(p.slug)).map((i) => i.key)).toEqual([]);
  });
});
