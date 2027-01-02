import "server-only";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { cjRequest } from "@/integrations/cj/client";
import { getSetting } from "@/modules/settings/service";
import { usdToEurCents } from "./cj-import";
import { heaviestVariant, listFreightOptions, pickFreight, recordFreight } from "./cj-curated-import";

/**
 * Relevé du transport CJ réel (Chine → France, variante la plus lourde) de tous les produits publiés.
 * Met à jour SupplierProduct.freightCents / freightMethod / freightCheckedAt ; ne change aucun prix de vente
 * et ne dépublie rien. L'ancien et le nouveau transport sont gardés dans le journal (supplier.cj_freight_refresh).
 * Pour quelques produits de chaque transporteur, garde aussi la réponse détaillée de CJ (taxes, droits de douane).
 */
const DAY = 86_400_000;
const FLUSH = 50;

/** Ne garde que les montants renseignés d'une option de transport. */
function amounts(o: Record<string, unknown> | undefined) {
  return Object.fromEntries(Object.entries(o ?? {}).filter(([k, v]) => /price|fee|tax|tariff|postage|aging|arrival/i.test(k) && !/cn$/i.test(k) && v != null && v !== ""));
}

type Link = { externalId: string | null; externalSku: string; externalProductId: string | null; freightCents: number | null; freightMethod: string | null; freightCheckedAt: Date | null; rawData: unknown };
const weightOf = (l: Link) => Number((l.rawData as { weightGrams?: number } | null)?.weightGrams ?? 0);

/** Détail des taxes et droits (POST /logistic/freightCalculateTip). Une erreur est notée, jamais bloquante. */
async function tipDetail(link: Link, logisticName: string) {
  try {
    const p = await cjRequest<Record<string, unknown>>("/product/query", { query: { pid: link.externalProductId ?? "" } });
    const v = ((p.variants as Record<string, unknown>[] | undefined) ?? []).find((x) => String(x.vid) === link.externalId) ?? {};
    const weight = Math.ceil(Number(v.variantWeight) || weightOf(link));
    const volume = Math.ceil(Number(v.variantVolume) / 1000 || weight * 5);
    const productProp = Array.isArray(p.productProEnSet) ? p.productProEnSet : ["COMMON"];
    const ask = (prop: unknown) => cjRequest<Record<string, unknown>[]>("/logistic/freightCalculateTip", {
      method: "POST",
      body: { reqDTOS: [{ srcAreaCode: "CN", destAreaCode: "FR", skuList: [link.externalSku], freightTrialSkuList: [{ sku: link.externalSku, skuQuantity: 1 }], weight, wrapWeight: weight, volume, productProp: prop, iossNumber: "CJ-IOSS" }] },
    });
    // La documentation annonce un texte, la fiche produit donne une liste : on essaie la liste, puis le texte.
    const data = await ask(productProp).catch(() => ask(productProp.join(",")));
    const nameOf = (o: Record<string, unknown>) => String((o.option as { enName?: string } | undefined)?.enName ?? "");
    const same = (data ?? []).filter((o) => nameOf(o) === logisticName);
    return { weight, volume, productProp, options: (same.length ? same : (data ?? []).slice(0, 3)).map((o) => ({ name: nameOf(o), ...amounts(o) })) };
  } catch (e) {
    return { error: (e as Error).message.slice(0, 300) };
  }
}

export async function refreshCjFreight({ budgetMs, maxAgeDays = 6, samplesPerMethod = 3, maxSamples = 15 }: { budgetMs: number; maxAgeDays?: number; samplesPerMethod?: number; maxSamples?: number }) {
  const started = Date.now();
  const { usdToEurRate } = await getSetting("cj");
  if (!usdToEurRate) return { status: "skipped" as const, reason: "Taux USD → EUR non renseigné" };
  const products = await db.product.findMany({
    where: { status: "PUBLISHED", deletedAt: null, supplierProducts: { some: { externalId: { not: null }, supplier: { type: "CJDROPSHIPPING", isEnabled: true } } } },
    select: { id: true, supplierProducts: { select: { externalId: true, externalSku: true, externalProductId: true, freightCents: true, freightMethod: true, freightCheckedAt: true, rawData: true } } },
  });
  const checkedAt = (p: (typeof products)[number]) => Math.min(...p.supplierProducts.map((l) => l.freightCheckedAt?.getTime() ?? 0));
  const due = products.filter((p) => checkedAt(p) < started - maxAgeDays * DAY).sort((a, b) => checkedAt(a) - checkedAt(b));

  const samples = new Map<string, number>();
  let sampled = 0, done = 0, failed = 0;
  let items: object[] = [];
  const flush = async () => {
    if (!items.length) return;
    await db.auditLog.create({ data: { action: "supplier.cj_freight_refresh", entityType: "Supplier", changes: { usdToEurRate, items: items as never } } });
    items = [];
  };
  for (const p of due) {
    if (Date.now() - started > budgetMs) break;
    const links = p.supplierProducts.filter((l) => l.externalId);
    const link = heaviestVariant(links.map((l) => ({ ...l, weightGrams: weightOf(l) })))!;
    const before = Math.max(...links.map((l) => l.freightCents ?? 0)) || null;
    try {
      const options = await listFreightOptions(link.externalId!);
      const pick = pickFreight(options);
      if (!pick) throw new Error("aucun transporteur CJ vers la France");
      const after = usdToEurCents(pick.usdCents, usdToEurRate);
      await recordFreight(p.id, after, pick.logisticName);
      const item: Record<string, unknown> = { productId: p.id, before, beforeMethod: link.freightMethod, after, method: pick.logisticName, usdCents: pick.usdCents, maxDays: pick.maxDays };
      const nth = samples.get(pick.logisticName) ?? 0;
      if (sampled < maxSamples && nth < samplesPerMethod) {
        samples.set(pick.logisticName, nth + 1);
        sampled++;
        item.calculate = amounts(options.find((o) => o.logisticName === pick.logisticName));
        item.tip = await tipDetail(link, pick.logisticName);
      }
      items.push(item);
      done++;
    } catch (e) {
      failed++;
      items.push({ productId: p.id, before, error: (e as Error).message.slice(0, 200) });
    }
    if (items.length >= FLUSH) await flush();
  }
  await flush();
  const result = { status: "done" as const, due: due.length, done, failed, remaining: due.length - done - failed };
  logger.info(result, "Relevé du transport CJ");
  return result;
}
