import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { makeProduct, resetDb } from "./helpers";
import { listProducts } from "@/modules/catalog/repository";

beforeEach(resetDb);

describe("Notre sélection", () => {
  it("ne liste que les produits publiés mis en avant", async () => {
    const a = await makeProduct();
    await makeProduct();
    await db.product.update({ where: { id: a.id }, data: { isFeatured: true, publishedAt: new Date() } });
    const r = await listProducts({ featured: true });
    expect(r.items.map((p) => p.id)).toEqual([a.id]);
  });
});
