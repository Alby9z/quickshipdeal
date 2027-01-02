/**
 * Remplit la base LOCALE avec les produits CJ déjà choisis et déjà rédigés en français
 * (cj-selection.ts et cj-texts). Lancé par IMPORTER-PRODUITS.cmd.
 *
 * - Refuse de démarrer si la base n'est pas sur cet ordinateur : la vraie boutique ne peut pas être touchée.
 * - Lecture seule chez CJ : aucune commande, aucun paiement.
 * - Mêmes contrôles que l'import habituel (marge après transport, stock, photo) ; jouets et articles
 *   bébé non importés tant que le marquage CE n'est pas vérifié.
 * - Peut être arrêté puis relancé : il reprend où il en était.
 */
import "dotenv/config";
import { db } from "@/lib/db";
import { getCjProduct } from "@/integrations/cj/catalog";
import { cjConfigured } from "@/integrations/cj/client";
import { refreshCategoryImages } from "@/modules/catalog/category-images";
import { bulkUpdateProducts } from "@/modules/products/service";
import { getSetting, setSetting } from "@/modules/settings/service";
import { importCjCategories, resolveShopCategory } from "@/modules/suppliers/cj";
import { applyCjCategorySuggestions } from "@/modules/suppliers/cj-category-suggestions";
import { importCuratedEntry } from "@/modules/suppliers/cj-curated-import";
import { CJ_SELECTION } from "@/modules/suppliers/cj-selection";
import { CJ_TEXTS } from "@/modules/suppliers/cj-texts";
import { refreshUsdToEurRate } from "@/modules/suppliers/fx-rate";

const PER_RUN = Math.max(1, Number(process.argv[2]) || 80);
const LOG = "supplier.cj_local_item";
const TOYS = "enfants-";

type Todo = { pid: string; name: string; short?: string; description: string; category?: string };
class Stop extends Error {}

function onlyLocal() {
  // Toutes les adresses connues du projet sont vérifiées, pas seulement DATABASE_URL.
  for (const [key, value] of Object.entries(process.env)) {
    if (!/^postgres(ql)?:/i.test(value ?? "")) continue;
    let host = "?";
    try {
      host = new URL(value!).hostname;
    } catch {
      /* adresse illisible : refusée */
    }
    if (!["localhost", "127.0.0.1"].includes(host)) throw new Stop(`${key} ne pointe pas vers cet ordinateur. Import annulé, rien n'a été modifié.`);
  }
  if (!process.env.DATABASE_URL) throw new Stop("DATABASE_URL est absente du fichier .env.");
  if (!cjConfigured()) throw new Stop("La clé CJ_API_KEY est absente du fichier .env.");
}

/** Un produit de chaque rayon à tour de rôle, pour que toute la boutique se remplisse en même temps. */
function mixed(list: Todo[]) {
  const groups = new Map<string, Todo[]>();
  for (const t of list) {
    const k = t.category?.split("-")[0] ?? "autre";
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const out: Todo[] = [];
  for (let i = 0; out.length < list.length; i++) for (const g of groups.values()) if (g[i]) out.push(g[i]!);
  return out;
}

async function supplierReady() {
  const old = await db.supplier.findFirst({ where: { type: "CJDROPSHIPPING", deletedAt: null }, orderBy: { createdAt: "asc" } });
  const supplier =
    old ??
    (await db.supplier.create({
      data: { name: "CJdropshipping", type: "CJDROPSHIPPING", isEnabled: true, website: "https://cjdropshipping.com", shipsFromCountry: "CN", processingDaysMin: 1, processingDaysMax: 3, marginRuleType: "percent", marginRuleValue: 15_000, notes: "Fiche créée par l'import local." },
    }));
  if (supplier.marginRuleType === "none") await db.supplier.update({ where: { id: supplier.id }, data: { marginRuleType: "percent", marginRuleValue: 15_000 } });
  if (!(await getSetting("cj")).usdToEurRate) {
    await refreshUsdToEurRate({ force: true }).catch(() => undefined);
    const cj = await getSetting("cj");
    if (!cj.usdToEurRate) await setSetting("cj", { ...cj, usdToEurRate: 0.92, rateUpdatedAt: new Date().toISOString() });
  }
  if (!(await db.supplierCategoryMap.count({ where: { supplierId: supplier.id } }))) {
    console.log("  Lecture des catégories CJ...");
    await importCjCategories(supplier.id);
  }
  await applyCjCategorySuggestions(supplier.id);
  return supplier.id;
}

async function categoryOf(supplierId: string, t: Todo) {
  if (t.category) return t.category;
  const detail = await getCjProduct(t.pid, { stock: false });
  const id = await resolveShopCategory(supplierId, detail.categoryId);
  return id ? (await db.category.findUnique({ where: { id }, select: { slug: true } }))?.slug : undefined;
}

async function one(supplierId: string, t: Todo): Promise<{ ok: boolean; reason: string }> {
  const category = await categoryOf(supplierId, t);
  if (!category) return { ok: false, reason: "pas de rayon correspondant" };
  if (category.startsWith(TOYS)) return { ok: false, reason: "marquage CE à vérifier (jouets, bébé)" };
  const r = await importCuratedEntry(supplierId, { pid: t.pid, category, name: t.name });
  if (r.status === "error") throw new Error(r.reason);
  if (r.status === "skipped") return { ok: false, reason: r.reason };
  await db.product.update({ where: { id: r.productId }, data: { name: t.name, shortDescription: t.short ?? null, description: t.description } });
  const variants = await db.productVariant.findMany({ where: { productId: r.productId }, select: { availability: true } });
  const sellable = (a: string) => a !== "OUT_OF_STOCK" && a !== "DISCONTINUED";
  if (variants.length && !variants.some((v) => sellable(v.availability))) return { ok: false, reason: "aucune variante vendable en France" };
  const pub = await bulkUpdateProducts([r.productId], "publish", null);
  return pub.done ? { ok: true, reason: `${(r.priceCents / 100).toFixed(2).replace(".", ",")} EUR` } : { ok: false, reason: pub.refused[0]?.reason ?? "non publiable" };
}

async function main() {
  onlyLocal();
  console.log("\n  QUICKSHIPDEALS - import des produits CJ sur cet ordinateur\n");
  await db.$queryRaw`SELECT 1`.catch(() => {
    throw new Stop("La base locale ne répond pas. Ouvrez Docker Desktop et démarrez « quickshipdeals », puis relancez.");
  });
  const supplierId = await supplierReady();

  const all: Todo[] = [
    ...CJ_SELECTION.filter((e) => e.description && !e.hold).map((e) => ({ pid: e.pid, name: e.name, short: e.short, description: e.description!, category: e.category })),
    ...Object.entries(CJ_TEXTS)
      .filter(([, t]) => t.name && t.description && !t.reject && !t.hold)
      .map(([pid, t]) => ({ pid, name: t.name!, short: t.short, description: t.description!, category: t.category })),
  ].filter((t) => !t.category?.startsWith(TOYS));
  const seen = new Set((await db.auditLog.findMany({ where: { action: LOG }, select: { entityId: true } })).map((x) => x.entityId));
  const known = all.filter((t) => t.category && !seen.has(t.pid));
  const rest = all.filter((t) => !t.category && !seen.has(t.pid));
  const todo = [...mixed(known), ...rest].slice(0, PER_RUN);
  if (!todo.length) return console.log("  Tout est déjà importé. Rien à faire.");
  console.log(`  ${todo.length} produits à contrôler. Laissez cette fenêtre ouverte.\n`);

  let added = 0,
    failures = 0;
  for (const [i, t] of todo.entries()) {
    const tag = `  [${String(i + 1).padStart(3)}/${todo.length}]`;
    try {
      const r = await one(supplierId, t);
      failures = 0;
      if (r.ok) added++;
      console.log(`${tag} ${r.ok ? "OK    " : "passe "} ${t.name} (${r.reason})`);
      await db.auditLog.create({ data: { action: LOG, entityType: "Product", entityId: t.pid, changes: { ok: r.ok, reason: r.reason } } });
    } catch (e) {
      // Panne réseau ou limite CJ : non journalisé, donc repris au prochain lancement.
      console.log(`${tag} erreur ${t.name} (${(e as Error).message.slice(0, 120)})`);
      if (++failures >= 4) throw new Stop("CJ refuse plusieurs demandes de suite (limite du jour ou réseau). Relancez plus tard, l'import reprendra ici.");
    }
  }
  await refreshCategoryImages().catch(() => undefined);
  const online = await db.product.count({ where: { status: "PUBLISHED", deletedAt: null } });
  console.log(`\n  TERMINE : ${added} produits ajoutés. ${online} produits visibles sur http://localhost:3000`);
  console.log(`  Il en reste ${all.length - seen.size - todo.length > 0 ? all.length - seen.size - todo.length : 0} à contrôler : relancez ce fichier pour continuer.`);
}

main()
  .catch((e) => {
    console.log(`\n  ARRET : ${(e as Error).message}`);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
