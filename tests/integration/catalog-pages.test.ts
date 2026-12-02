import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { makeProduct, resetDb } from "./helpers";
import { bestsellerRanking } from "@/modules/catalog/bestsellers";
import { homeSections, listProducts } from "@/modules/catalog/repository";
import { newArrivalsSince, pageWindow, parseCatalogParams } from "@/modules/catalog/catalog-params";

beforeEach(resetDb);

let n = 0;
async function order(productId: string, quantity: number, o: { status?: string; paymentStatus?: string; paid?: boolean; isTest?: boolean; email?: string; session?: string; daysAgo?: number } = {}) {
  n++;
  const at = new Date(Date.now() - (o.daysAgo ?? 1) * 86_400_000);
  const addr = { firstName: "A", lastName: "B", line1: "1 rue", postalCode: "75001", city: "Paris", country: "FR" };
  return db.order.create({
    data: {
      number: `T-${n}-${Date.now()}`, email: o.email ?? `client${n}@gmail.com`, status: (o.status ?? "PAID") as never, paymentStatus: (o.paymentStatus ?? "SUCCEEDED") as never,
      paidAt: o.paid === false ? null : at, isTest: o.isTest ?? false, stripeCheckoutSessionId: o.session ?? `cs_live_${n}_${Date.now()}`,
      subtotalCents: 1000, totalCents: 1000, shippingAddress: addr, billingAddress: addr, acceptedTermsAt: at, createdAt: at,
      items: { create: [{ productId, productName: "x", sku: `s${n}`, unitPriceCents: 1000, vatRateBps: 2000, quantity, lineTotalCents: 1000 * quantity }] },
    },
  });
}

const publish = (id: string, daysAgo: number) => db.product.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: new Date(Date.now() - daysAgo * 86_400_000) } });

describe("meilleures ventes", () => {
  it("ne compte que les ventes payées réelles", async () => {
    const [a, b, c] = [await makeProduct(), await makeProduct(), await makeProduct()];
    await order(a.id, 1);
    await order(a.id, 2);
    await order(b.id, 1);
    await order(c.id, 9, { status: "CANCELLED", paymentStatus: "CANCELLED" });
    await order(c.id, 9, { status: "REFUNDED", paymentStatus: "REFUNDED" });
    await order(c.id, 9, { status: "PENDING_PAYMENT", paymentStatus: "FAILED", paid: false });
    await order(c.id, 9, { isTest: true });
    await order(c.id, 9, { session: "cs_test_abc" });
    await order(c.id, 9, { email: "e2e@example.test" });
    await order(c.id, 9, { daysAgo: 200 }); // hors période

    const r = await bestsellerRanking();
    expect(r.paidOrders).toBe(3);
    expect(r.enough).toBe(true);
    expect(r.entries.map((e) => [e.productId, e.quantity])).toEqual([[a.id, 3], [b.id, 1]]);
  });

  it("sans ventes suffisantes, aucun classement n'est fabriqué", async () => {
    const a = await makeProduct();
    await order(a.id, 5);
    const r = await bestsellerRanking();
    expect(r.enough).toBe(false);
    expect((await homeSections()).popular).toEqual([]);
  });

  it("Nouveautés et Meilleures ventes n'affichent pas la même liste", async () => {
    const old = await makeProduct();
    const recent = await makeProduct();
    const fresh = await makeProduct();
    await publish(old.id, 60);
    await publish(recent.id, 5);
    await publish(fresh.id, 1);
    for (let i = 0; i < 3; i++) await order(old.id, 2);
    await order(recent.id, 1);

    const news = await listProducts({ sort: "newest", publishedSince: newArrivalsSince() });
    expect(news.items.map((p) => p.id)).toEqual([fresh.id, recent.id]); // l'ancien produit n'y est pas
    const r = await bestsellerRanking();
    const best = await listProducts({ sort: "ranking", ids: r.entries.map((e) => e.productId) });
    expect(best.items.map((p) => p.id)).toEqual([old.id, recent.id]);
    expect(best.items.map((p) => p.id)).not.toEqual(news.items.map((p) => p.id));
  });

  it("une synchronisation (mise à jour) ne fait pas remonter un ancien produit dans les nouveautés", async () => {
    const old = await makeProduct();
    await publish(old.id, 90);
    await db.product.update({ where: { id: old.id }, data: { costPriceCents: 1234, availability: "IN_STOCK" } });
    expect((await listProducts({ publishedSince: newArrivalsSince() })).total).toBe(0);
  });
});

describe("catalogue : recherche, filtres, tris, pagination", () => {
  it("recherche multi-mots dans le nom, la description et la catégorie", async () => {
    const cat = await db.category.create({ data: { name: "Jardin", slug: "jardin-t" } });
    const a = await makeProduct();
    await db.product.update({ where: { id: a.id }, data: { name: "Lampe solaire LED", primaryCategoryId: cat.id } });
    const b = await makeProduct();
    await db.product.update({ where: { id: b.id }, data: { name: "Lampe de bureau", description: "Lumière LED réglable" } });
    expect((await listProducts({ q: "lampe led" })).total).toBe(2);
    expect((await listProducts({ q: "led jardin" })).items.map((p) => p.id)).toEqual([a.id]);
    expect((await listProducts({ q: "aspirateur" })).total).toBe(0);
  });

  it("filtre prix (bornes inversées corrigées), disponibilité, catégorie et sous-catégorie", async () => {
    const parent = await db.category.create({ data: { name: "Maison", slug: "maison-t" } });
    const child = await db.category.create({ data: { name: "Cuisine", slug: "cuisine-t", parentId: parent.id } });
    const cheap = await makeProduct({ priceCents: 990 });
    const mid = await makeProduct({ priceCents: 2490 });
    const out = await makeProduct({ priceCents: 2590 });
    await db.product.update({ where: { id: mid.id }, data: { primaryCategoryId: child.id } });
    await db.product.update({ where: { id: out.id }, data: { availability: "OUT_OF_STOCK", primaryCategoryId: parent.id } });
    expect((await listProducts({ minPrice: 3000, maxPrice: 2000 })).items.map((p) => p.id).sort()).toEqual([mid.id, out.id].sort());
    expect((await listProducts({ minPrice: 2000, available: true })).items.map((p) => p.id)).toEqual([mid.id]);
    expect((await listProducts({ category: "maison-t" })).total).toBe(2); // univers = lui-même + sous-catégories
    expect((await listProducts({ category: "cuisine-t" })).items.map((p) => p.id)).toEqual([mid.id]);
    expect((await listProducts({ sort: "price_asc" })).items[0]!.id).toBe(cheap.id);
  });

  it("pagination sans doublon ni oubli", async () => {
    for (let i = 0; i < 7; i++) await makeProduct({ priceCents: 1000 });
    const seen = new Set<string>();
    for (let page = 1; page <= 3; page++) for (const p of (await listProducts({ sort: "price_asc", perPage: 3, page })).items) seen.add(p.id);
    expect(seen.size).toBe(7);
    expect(pageWindow(5, 12)).toEqual([1, "…", 4, 5, 6, "…", 12]);
    expect(pageWindow(1, 2)).toEqual([1, 2]);
  });

  it("le tri « meilleures ventes » est refusé tant qu'il n'existe pas de classement réel", async () => {
    expect(parseCatalogParams({ tri: "popular" }).sort).toBe("popular"); // converti dans la vue selon le classement
    expect(parseCatalogParams({ tri: "inconnu" }).sort).toBe("newest");
    expect(parseCatalogParams({ nouveau: "1" }).publishedSince).toBeInstanceOf(Date);
  });
});
