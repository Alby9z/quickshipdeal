import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { cjTokenInfo, renewCjToken } from "@/integrations/cj/client";
import { fetchCjCategories } from "@/integrations/cj/catalog";

/** Teste réellement la connexion CJ : obtention du jeton puis lecture de l'arbre des catégories. */
export async function testCjConnection() {
  await renewCjToken(); // authentification neuve avec la clé actuelle (l'ancien jeton reste si elle échoue)
  const categories = await fetchCjCategories();
  const token = await cjTokenInfo();
  return {
    accountId: token?.accountId ?? null,
    tokenExpiresAt: token?.accessTokenExpiresAt ?? null,
    categoryCount: categories.filter((c) => c.level === 3).length,
  };
}

export async function requireCjSupplier(supplierId: string) {
  const s = await db.supplier.findFirst({ where: { id: supplierId, deletedAt: null } });
  if (!s || s.type !== "CJDROPSHIPPING") throw new AppError("Ce fournisseur n'est pas de type CJdropshipping.");
  return s;
}

/**
 * Importe (ou met à jour) l'arbre des catégories CJ. Les correspondances déjà choisies
 * par l'administrateur sont conservées.
 */
export async function importCjCategories(supplierId: string) {
  await requireCjSupplier(supplierId);
  const cats = await fetchCjCategories();
  for (let i = 0; i < cats.length; i += 200) {
    const chunk = cats.slice(i, i + 200);
    await db.$transaction(
      chunk.map((c) =>
        db.supplierCategoryMap.upsert({
          where: { supplierId_externalId: { supplierId, externalId: c.externalId } },
          create: { supplierId, externalId: c.externalId, name: c.name, level: c.level, parentExternalId: c.parentExternalId, path: c.path },
          update: { name: c.name, level: c.level, parentExternalId: c.parentExternalId, path: c.path },
        }),
      ),
    );
  }
  return { total: cats.length, leaves: cats.filter((c) => c.level === 3).length };
}

/** Enregistre les correspondances catégorie CJ → catégorie boutique (null = aucune). */
export async function saveCjCategoryMapping(supplierId: string, entries: { mapId: string; categoryId: string | null }[]) {
  await requireCjSupplier(supplierId);
  return saveCategoryMapping(supplierId, entries);
}

/** Correspondances catégorie fournisseur → catégorie boutique, commun à tous les fournisseurs (filtré par supplierId). */
export async function saveCategoryMapping(supplierId: string, entries: { mapId: string; categoryId: string | null }[]) {
  const ids = entries.map((e) => e.categoryId).filter((v): v is string => Boolean(v));
  const valid = new Set((await db.category.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((c) => c.id));
  await db.$transaction(
    entries.map((e) =>
      db.supplierCategoryMap.updateMany({
        where: { id: e.mapId, supplierId },
        data: { categoryId: e.categoryId && valid.has(e.categoryId) ? e.categoryId : null },
      }),
    ),
  );
  return entries.length;
}

/**
 * Catégorie boutique d'un produit CJ : correspondance du 3e niveau,
 * sinon celle de son parent (2e niveau), sinon du 1er niveau.
 */
export async function resolveShopCategory(supplierId: string, cjCategoryId: string | null): Promise<string | null> {
  let externalId = cjCategoryId;
  for (let depth = 0; externalId && depth < 3; depth++) {
    const m = await db.supplierCategoryMap.findUnique({ where: { supplierId_externalId: { supplierId, externalId } } });
    if (!m) return null;
    if (m.categoryId) return m.categoryId;
    externalId = m.parentExternalId;
  }
  return null;
}
