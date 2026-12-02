import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { makeProduct, makeStaff, resetDb } from "./helpers";
import { checkPromotion, savePromotion, setPromotionActive } from "@/modules/promotions/service";
import { homePromotions, listProducts, getProductBySlug } from "@/modules/catalog/repository";
import { activeTickerItems } from "@/modules/banners/service";
import { saveProduct } from "@/modules/products/service";

beforeEach(resetDb);

const day = 86_400_000;
const ago = (d: number) => new Date(Date.now() - d * day);
const base = { name: "Offre", type: "PERCENT" as const, value: 2000, startsAt: ago(0.01), endsAt: new Date(Date.now() + 7 * day), isActive: true };

async function publish(id: string) {
  await db.product.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: ago(3) } });
  await db.productImage.create({ data: { productId: id, url: "https://example.test/i.jpg", alt: "photo" } });
}

describe("promotions", () => {
  it("prix barré = prix le plus bas des 30 derniers jours, pas un prix gonflé", async () => {
    const staff = await makeStaff();
    const p = await makeProduct({ priceCents: 3000, costPriceCents: 800 });
    await publish(p.id);
    // Le prix est passé de 2500 à 3000 il y a 10 jours : la référence est 2500, pas 3000.
    await db.priceHistory.create({ data: { productId: p.id, field: "priceCents", oldValueCents: 2500, newValueCents: 3000, source: "admin", createdAt: ago(10) } });
    await savePromotion({ ...base, items: [{ productId: p.id, variantIds: [] }] }, staff.id);
    const card = (await listProducts({ onSale: true })).items[0]!;
    expect(card.price.unitCents).toBe(2400);
    expect(card.price.compareAtCents).toBe(2500);
    expect(card.price.discountPercent).toBe(4);
  });

  it("refuse une fausse réduction (prix promo ≥ prix de référence)", async () => {
    const staff = await makeStaff();
    const p = await makeProduct({ priceCents: 3000, costPriceCents: 500 });
    await db.priceHistory.create({ data: { productId: p.id, field: "priceCents", oldValueCents: 2000, newValueCents: 3000, source: "admin", createdAt: ago(5) } });
    await expect(savePromotion({ ...base, value: 1000, items: [{ productId: p.id, variantIds: [] }] }, staff.id)).rejects.toThrow(/fausse réduction/);
  });

  it("refuse une promotion qui fait vendre à perte (transport CJ compté)", async () => {
    const p = await makeProduct({ priceCents: 1990, costPriceCents: 1000 });
    await db.auditLog.create({ data: { action: "supplier.cj_discovery_item", entityType: "Supplier", entityId: "s", changes: { productId: p.id, freightCents: 400 } } });
    const r = await checkPromotion({ ...base, value: 3000, items: [{ productId: p.id, variantIds: [] }] });
    expect(r.errors.join()).toMatch(/perte/);
  });

  it("dates de validité : programmée, en cours, expirée, désactivée", async () => {
    const staff = await makeStaff();
    const p = await makeProduct({ priceCents: 3000, costPriceCents: 500 });
    await publish(p.id);
    const { promotion } = await savePromotion({ ...base, startsAt: new Date(Date.now() + day), endsAt: new Date(Date.now() + 2 * day), items: [{ productId: p.id, variantIds: [] }] }, staff.id);
    expect((await listProducts({ onSale: true })).total).toBe(0);
    await db.promotion.update({ where: { id: promotion.id }, data: { startsAt: ago(2), endsAt: ago(1) } });
    expect((await listProducts({ onSale: true })).total).toBe(0);
    await db.promotion.update({ where: { id: promotion.id }, data: { endsAt: new Date(Date.now() + day) } });
    expect((await listProducts({ onSale: true })).total).toBe(1);
    await setPromotionActive(promotion.id, false, staff.id);
    expect((await listProducts({ onSale: true })).total).toBe(0);
    expect(await db.promotionHistory.count({ where: { promotionId: promotion.id } })).toBe(2);
  });

  it("promotion par variante : seule la variante choisie est réduite, au panier comme sur la fiche", async () => {
    const staff = await makeStaff();
    const p = await makeProduct({ priceCents: 3000, costPriceCents: 500 });
    await publish(p.id);
    const red = await db.productVariant.create({ data: { productId: p.id, sku: `R-${Date.now()}`, name: "Rouge" } });
    const blue = await db.productVariant.create({ data: { productId: p.id, sku: `B-${Date.now()}`, name: "Bleu", priceCents: 3400, costPriceCents: 600 } });
    await savePromotion({ ...base, items: [{ productId: p.id, variantIds: [blue.id] }] }, staff.id);
    const full = (await getProductBySlug(p.slug))!;
    expect(full.priceFor(red)).toMatchObject({ unitCents: 3000, onSale: false });
    expect(full.priceFor(blue)).toMatchObject({ unitCents: 2720, compareAtCents: 3400, discountPercent: 20 });
    expect(full.price.onSale).toBe(false); // prix « à partir de » non barré pour une offre limitée à une variante
  });

  it("accueil : promotions mises en avant d'abord, uniquement des réductions réelles", async () => {
    const staff = await makeStaff();
    const a = await makeProduct({ priceCents: 3000, costPriceCents: 500 });
    const b = await makeProduct({ priceCents: 3000, costPriceCents: 500 });
    await publish(a.id);
    await publish(b.id);
    await savePromotion({ ...base, name: "Normale", items: [{ productId: a.id, variantIds: [] }] }, staff.id);
    await savePromotion({ ...base, name: "Vedette", isFeatured: true, badgeLabel: "Offre de saison", items: [{ productId: b.id, variantIds: [] }] }, staff.id);
    const home = await homePromotions();
    expect(home.map((x) => x.id)).toEqual([b.id, a.id]);
    expect(home[0]!.offer).toMatchObject({ label: "Offre de saison" });
  });

  it("prix promo saisi sur la fiche : refusé s'il n'est pas une vraie réduction", async () => {
    const p = await makeProduct({ priceCents: 3000, costPriceCents: 500 });
    await db.priceHistory.create({ data: { productId: p.id, field: "priceCents", oldValueCents: 2500, newValueCents: 3000, source: "admin", createdAt: ago(3) } });
    const { checkProductSalePrice } = await import("@/modules/promotions/service");
    await expect(checkProductSalePrice(db, p.id, 3000, 2600, null)).rejects.toThrow(/fausse réduction/);
    expect(await checkProductSalePrice(db, p.id, 3000, 2290, null)).toEqual({ saleReferenceCents: 2500 });
    expect(typeof saveProduct).toBe("function");
  });
});

describe("bandeaux défilants", () => {
  it("n'affiche que les bandeaux actifs dans leurs dates, avec le seuil réel et des liens sûrs", async () => {
    const cat = await db.category.create({ data: { name: "Jardin", slug: "jardin-b" } });
    const p = await makeProduct();
    await db.product.update({ where: { id: p.id }, data: { status: "DRAFT" } });
    await db.announcementBanner.createMany({
      data: [
        { message: "Promotions en cours", linkUrl: "/promotions", position: 1 },
        { message: "Livraison offerte dès {seuil}", position: 2 },
        { message: "Ancien", endsAt: ago(1), position: 3 },
        { message: "Futur", startsAt: new Date(Date.now() + day), position: 4 },
        { message: "Désactivé", isActive: false, position: 5 },
        { message: "Rayon jardin", categoryId: cat.id, position: 6 },
        { message: "Produit dépublié", productId: p.id, position: 7 },
        { message: "Lien piégé", linkUrl: "javascript:alert(1)", position: 8 },
      ],
    });
    let items = await activeTickerItems();
    // Aucun seuil configuré : le message {seuil} est masqué plutôt que de promettre un montant faux.
    expect(items.map((i) => i.text)).toEqual(["Promotions en cours", "Rayon jardin", "Lien piégé"]);
    expect(items.find((i) => i.text === "Rayon jardin")!.href).toBe("/categorie/jardin-b");
    expect(items.find((i) => i.text === "Lien piégé")!.href).toBeNull();
    await db.shippingRate.create({ data: { name: "Colissimo", priceCents: 490, freeAboveCents: 4900, countries: ["FR"], minDays: 5, maxDays: 10 } });
    items = await activeTickerItems();
    expect(items[1]!.text).toBe("Livraison offerte dès 49 €");
  });
});
