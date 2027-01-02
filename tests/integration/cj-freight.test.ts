import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { resetDb } from "./helpers";
import * as client from "@/integrations/cj/client";
import { refreshCjFreight } from "@/modules/suppliers/cj-freight";

beforeEach(async () => {
  await resetDb();
  await db.appSetting.create({ data: { key: "cj", value: { usdToEurRate: 0.9 } } });
});
afterEach(() => vi.restoreAllMocks());

it("relève le transport de la variante la plus lourde, garde l'ancien montant et ne touche pas au prix", async () => {
  const s = await db.supplier.create({ data: { name: "CJ", type: "CJDROPSHIPPING", isEnabled: true } });
  const cat = await db.category.create({ data: { name: "C", slug: "c" } });
  const p = await db.product.create({ data: { name: "P", slug: "p", sku: "P", status: "PUBLISHED", priceCents: 3000, primaryCategoryId: cat.id, description: "" } });
  for (const [vid, w] of [["V1", 100], ["V2", 900]] as const)
    await db.supplierProduct.create({ data: { supplierId: s.id, productId: p.id, externalSku: vid, externalId: vid, externalProductId: "PID", freightCents: 500, freightMethod: "Ancien", rawData: { weightGrams: w } } });
  const calls: { path: string; body?: unknown }[] = [];
  vi.spyOn(client, "cjRequest").mockImplementation((async (path: string, o: { body?: unknown }) => {
    calls.push({ path, body: o?.body });
    if (path === "/logistic/freightCalculate") return [{ logisticName: "Lent", logisticPrice: 5, logisticAging: "20-40" }, { logisticName: "Bon", logisticPrice: "10.00", logisticAging: "8-15", taxesFee: 2 }];
    if (path === "/product/query") return { productProEnSet: ["COMMON"], variants: [{ vid: "V2", variantWeight: 900, variantVolume: 1000000 }] };
    return [{ option: { enName: "Bon" }, tariff: 3.2, taxesFee: 2 }];
  }) as never);

  expect(await refreshCjFreight({ budgetMs: 60_000 })).toMatchObject({ done: 1, failed: 0, remaining: 0 });
  expect(calls[0]!.body).toMatchObject({ products: [{ vid: "V2" }] });
  const links = await db.supplierProduct.findMany();
  expect(links.every((l) => l.freightCents === 900 && l.freightMethod === "Bon" && l.freightCheckedAt)).toBe(true);
  expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).priceCents).toBe(3000);
  const log = await db.auditLog.findFirstOrThrow({ where: { action: "supplier.cj_freight_refresh" } });
  expect(log.changes).toMatchObject({ items: [{ before: 500, after: 900, calculate: { taxesFee: 2 }, tip: { options: [{ name: "Bon", tariff: 3.2 }] } }] });
  // Relevé récent : rien à refaire.
  expect(await refreshCjFreight({ budgetMs: 60_000 })).toMatchObject({ due: 0 });
});
