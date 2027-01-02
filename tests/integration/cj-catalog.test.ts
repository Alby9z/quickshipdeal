import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { getCjProduct } from "@/integrations/cj/catalog";

// Clé factice : aucun appel réseau réel, fetch est simulé. Réponses calquées sur celles reçues de CJ le 01/12/2026.
process.env.CJ_API_KEY = "CJ0000000@api@test-key";

const ok = (data: unknown) => new Response(JSON.stringify({ code: 200, result: true, message: "Success", data }), { status: 200 });
const detail = {
  pid: "P1", productNameEn: "Dog Brush", productSku: "SKU1", bigImage: "https://img/1.jpg", sellPrice: "5.61", productKeyEn: "Color",
  variants: [
    { vid: "V1", variantNameEn: "Dog Brush White", variantKey: "White", variantSellPrice: 5.61, inventoryNum: null, inventories: null },
    { vid: "V2", variantNameEn: "Dog Brush Pink", variantKey: "Pink", variantSellPrice: 5.61, inventoryNum: null, inventories: null },
  ],
};

function mock(stock: (path: string) => Response) {
  vi.stubGlobal("fetch", async (input: URL | string) => {
    const path = new URL(String(input)).pathname.replace("/api2.0/v1", "");
    if (path.endsWith("/getAccessToken")) return ok({ accessToken: "tok", accessTokenExpiryDate: new Date(Date.now() + 86_400_000).toISOString() });
    if (path === "/product/query") return ok(detail);
    return stock(path);
  });
}

beforeEach(async () => {
  await db.integrationToken.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());

describe("détail produit CJ", () => {
  it("ne relit pas le stock quand le détail le donne pour toutes les variantes", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", async (input: URL | string) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith("/getAccessToken")) return ok({ accessToken: "tok", accessTokenExpiryDate: new Date(Date.now() + 86_400_000).toISOString() });
      if (path.endsWith("/getInventoryByPid")) calls++;
      return ok({ ...detail, variants: detail.variants.map((v, i) => ({ ...v, inventories: [{ countryCode: "CN", totalInventory: i * 5 }] })) });
    });
    const p = await getCjProduct("P1");
    expect(p.variants.map((v) => v.inventory)).toEqual([0, 5]);
    expect(calls).toBe(0);
  });
  it("lit le stock réel de chaque variante (tous entrepôts) quand le détail ne le donne pas", async () => {
    mock(() =>
      ok({
        variantInventories: [
          { vid: "V1", inventory: [{ countryCode: "CN", totalInventory: 36773 }, { countryCode: "US", totalInventory: 10 }] },
          { vid: "V2", inventory: [{ countryCode: "CN", totalInventory: 0 }] },
        ],
      }),
    );
    const p = await getCjProduct("P1");
    expect(p.variants.map((v) => [v.vid, v.inventory, v.options])).toEqual([
      ["V1", 36783, { Color: "White" }],
      ["V2", 0, { Color: "Pink" }],
    ]);
  });

  it("si la lecture du stock échoue, le stock reste inconnu (rien d'inventé)", async () => {
    mock(() => new Response(JSON.stringify({ code: 1600200, result: false, message: "Too Many Requests", data: null }), { status: 200 }));
    const p = await getCjProduct("P1");
    expect(p.variants.map((v) => v.inventory)).toEqual([null, null]);
  });
});
