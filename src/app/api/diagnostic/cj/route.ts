import { NextResponse } from "next/server";
import { diagnosticAllowed } from "@/lib/diagnostic-auth";
import { cjRequest, cjTokenInfo, CjApiError } from "@/integrations/cj/client";
import { fetchCjCategories, getCjProduct, searchCjProducts } from "@/integrations/cj/catalog";

/**
 * Diagnostic de la connexion CJ, en LECTURE SEULE (aucun produit importé, aucune commande).
 * Disponible uniquement sur les déploiements Preview, avec la même clé que /api/diagnostic/cj-import
 * (en-tête x-diagnostic-key) : sans elle, n'importe qui trouvant l'URL d'une Preview pouvait interroger
 * l'API CJ avec la clé de la boutique. En production, la route répond 404. Aucune clé ni jeton n'est renvoyé.
 */
// Empreinte SHA-256 de la clé de diagnostic CJ (identique à /api/diagnostic/cj-import).
const KEY_SHA256 = "b82baf00db518c5fb2319d4f021f85232d8636dc8c437cca0dd8e6675e047ded";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!diagnosticAllowed(req, KEY_SHA256)) return new NextResponse("Not found", { status: 404 });
  const params = new URL(req.url).searchParams;
  const keyword = params.get("q") ?? undefined;
  // Mode « candidats » (lecture seule) : pour chaque mot-clé séparé par « | », les produits CJ
  // les plus repris par les boutiques (listedNum), avec prix, stock et catégorie CJ.
  const many = params.get("candidates");
  if (many) {
    const size = Math.min(Number(params.get("size") ?? 30) || 30, 50);
    const out: Record<string, unknown> = {};
    for (const kw of many.split("|").map((k) => k.trim()).filter(Boolean).slice(0, 12)) {
      try {
        const raw = await cjRequest<{ totalRecords?: number; content?: { productList?: Record<string, unknown>[] }[] }>("/product/listV2", { query: { keyWord: kw, page: 1, size } });
        const list = (raw?.content ?? []).flatMap((c) => c.productList ?? []);
        out[kw] = {
          total: raw?.totalRecords ?? null,
          items: list
            .filter((p) => p.bigImage)
            .sort((a, b) => Number(b.listedNum ?? 0) - Number(a.listedNum ?? 0))
            .slice(0, 10)
            .map((p) => `${p.id}|${p.sellPrice}|${p.listedNum ?? 0}|${p.warehouseInventoryNum ?? p.totalVerifiedInventory ?? "?"}|${String(p.nameEn ?? "").slice(0, 70)}`),
        };
      } catch (e) {
        out[kw] = { ok: false, error: e instanceof CjApiError ? { code: e.code ?? null, message: e.message } : String((e as Error).message) };
      }
    }
    return NextResponse.json({ ok: true, candidates: out });
  }
  const steps: Record<string, unknown> = {};
  const fail = (step: string, e: unknown) => ({ ok: false, step, error: e instanceof CjApiError ? { code: e.code ?? null, message: e.message } : String((e as Error).message) });
  try {
    const cats = await fetchCjCategories();
    const token = await cjTokenInfo();
    steps.auth = { ok: true, accountId: token?.accountId ?? null, tokenExpiresAt: token?.accessTokenExpiresAt ?? null };
    steps.categories = { level1: cats.filter((c) => c.level === 1).map((c) => c.name), level3Count: cats.filter((c) => c.level === 3).length };
    if (new URL(req.url).searchParams.has("tree")) return NextResponse.json({ ok: true, ...steps, tree: cats.filter((c) => c.level >= 2).map((c) => c.path) });
  } catch (e) {
    return NextResponse.json({ ...steps, ...fail("auth/categories", e) });
  }
  try {
    const list = await searchCjProducts({ keyWord: keyword, page: 1, size: 10 });
    steps.search = { ok: true, total: list.total, totalPages: list.totalPages, sample: list.items.map((p) => ({ pid: p.pid, name: p.name, priceUsdCents: p.priceUsdCents, inventory: p.inventory, hasImage: Boolean(p.image) })) };
    const raw = await cjRequest<{ content?: { productList?: Record<string, unknown>[] }[] }>("/product/listV2", { query: { keyWord: keyword, page: 1, size: 1 } });
    steps.searchFields = Object.keys(raw?.content?.[0]?.productList?.[0] ?? {});
    const first = list.items[0];
    if (first) {
      const d = await getCjProduct(first.pid);
      const r = d.raw as Record<string, unknown>;
      const v0 = ((r.variants as Record<string, unknown>[] | undefined) ?? [])[0] ?? {};
      steps.detail = {
        ok: true, pid: d.pid, name: d.name, images: d.images.length, descriptionLength: d.description?.length ?? 0, priceUsdCents: d.priceUsdCents,
        variants: d.variants.slice(0, 5).map((v) => ({ vid: v.vid, name: v.name, options: v.options, priceUsdCents: v.priceUsdCents, inventory: v.inventory })),
        variantCount: d.variants.length, productFields: Object.keys(r), variantFields: Object.keys(v0),
        variantStockRaw: { inventoryNum: v0.inventoryNum ?? null, inventories: v0.inventories ?? null },
      };
      // Sources de stock candidates (lecture seule) : on garde celle qui répond avec des quantités.
      const probe = async (label: string, path: string, query: Record<string, string>) => {
        try {
          steps[label] = { ok: true, data: await cjRequest<unknown>(path, { query }) };
        } catch (e) {
          steps[label] = fail(label, e);
        }
      };
      const vid = String(v0.vid ?? "");
      if (vid) await probe("stockByVid", "/product/stock/queryByVid", { vid });
      await probe("stockByPid", "/product/stock/getInventoryByPid", { pid: d.pid });
    }
  } catch (e) {
    return NextResponse.json({ ...steps, ...fail("search/detail", e) });
  }
  return NextResponse.json({ ok: true, ...steps });
}
