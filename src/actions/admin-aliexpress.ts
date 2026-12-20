"use server";

import { adminAction, str, bool } from "@/lib/admin-action";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import { audit } from "@/modules/audit/service";
import { getSetting, setSetting } from "@/modules/settings/service";
import { AliExpressApiError, forgetAliExpressToken } from "@/integrations/aliexpress/client";
import { aeProductIdFrom } from "@/integrations/aliexpress/parse";
import { ensureAliExpressSupplier, importAeCategories, importAliExpressProduct, requireAeSupplier, testAliExpressConnection } from "@/modules/suppliers/aliexpress";
import { loadDuplicateIndex } from "@/modules/suppliers/duplicates";
import { saveCategoryMapping } from "@/modules/suppliers/cj";

/** Actions d'administration du fournisseur AliExpress. Aucune ne publie de produit ni ne passe de commande payée. */

function aeErrorMessage(e: unknown) {
  if (e instanceof AliExpressApiError) return e.code ? `AliExpress a refusé la demande (${e.code}) : ${e.message}` : `Échec de la connexion à AliExpress : ${e.message}`;
  if (e instanceof AppError) return e.message;
  return (e as Error).message;
}

export const aeSetupAction = adminAction<{ id: string }>("supplier:write", async (user) => {
  const { supplier, created } = await ensureAliExpressSupplier();
  if (created) await audit({ actorId: user.id, action: "supplier.create", entityType: "Supplier", entityId: supplier.id, changes: { type: "ALIEXPRESS", isEnabled: false, marginRule: { type: supplier.marginRuleType, value: supplier.marginRuleValue } } });
  return { message: created ? "Fiche AliExpress créée (désactivée), règle de marge recopiée de CJ." : "La fiche AliExpress existe déjà.", data: { id: supplier.id }, revalidate: ["/admin/fournisseurs"] };
});

export const aeTestConnectionAction = adminAction("supplier:write", async (user, f) => {
  const supplierId = str(f, "supplierId");
  await requireAeSupplier(supplierId);
  try {
    const r = await testAliExpressConnection();
    await audit({ actorId: user.id, action: "supplier.aliexpress_test", entityType: "Supplier", entityId: supplierId, changes: { ok: true } });
    return { message: `Connexion AliExpress réussie : compte ${r.account ?? "?"}, ${r.categoryCount} catégories, jeton valable jusqu'au ${r.tokenExpiresAt ? formatDate(r.tokenExpiresAt) : "?"}.`, revalidate: [`/admin/fournisseurs/${supplierId}`] };
  } catch (e) {
    const message = aeErrorMessage(e);
    await audit({ actorId: user.id, action: "supplier.aliexpress_test", entityType: "Supplier", entityId: supplierId, changes: { ok: false, error: message.slice(0, 300) } });
    throw new AppError(message);
  }
});

export const aeDisconnectAction = adminAction("supplier:write", async (user, f) => {
  const supplierId = str(f, "supplierId");
  await requireAeSupplier(supplierId);
  await forgetAliExpressToken();
  await audit({ actorId: user.id, action: "supplier.aliexpress_disconnect", entityType: "Supplier", entityId: supplierId });
  return { message: "Compte AliExpress déconnecté.", revalidate: [`/admin/fournisseurs/${supplierId}`] };
});

export const aeImportCategoriesAction = adminAction("supplier:write", async (user, f) => {
  const supplierId = str(f, "supplierId");
  try {
    const r = await importAeCategories(supplierId);
    await audit({ actorId: user.id, action: "supplier.aliexpress_categories_import", entityType: "Supplier", entityId: supplierId, changes: r });
    return { message: `${r.total} catégories AliExpress importées.`, revalidate: [`/admin/fournisseurs/${supplierId}/categories-aliexpress`] };
  } catch (e) {
    throw new AppError(aeErrorMessage(e));
  }
});

export const aeSaveCategoryMappingAction = adminAction("supplier:write", async (user, f) => {
  const supplierId = str(f, "supplierId");
  await requireAeSupplier(supplierId);
  const entries: { mapId: string; categoryId: string | null }[] = [];
  for (const [k, v] of f.entries()) if (k.startsWith("map_") && typeof v === "string") entries.push({ mapId: k.slice(4), categoryId: v || null });
  const n = await saveCategoryMapping(supplierId, entries);
  await audit({ actorId: user.id, action: "supplier.aliexpress_categories_mapping", entityType: "Supplier", entityId: supplierId, changes: { count: n } });
  return { message: "Correspondances enregistrées", revalidate: [`/admin/fournisseurs/${supplierId}/categories-aliexpress`] };
});

const MAX_IMPORT = 10;

/** Import des produits cochés (et/ou liens collés) en BROUILLON, après contrôle de marge du moteur commun. */
export const aeImportProductsAction = adminAction("product:write", async (user, f) => {
  const supplierId = str(f, "supplierId");
  const fromLinks = str(f, "links").split(/[\s,]+/).filter(Boolean).map((l) => aeProductIdFrom(l));
  if (fromLinks.some((x) => x === null)) throw new AppError("Un lien ou identifiant AliExpress est illisible (attendu : …/item/1005….html ou l'identifiant numérique).");
  const ids = [...new Set([...f.getAll("pid").map(String).filter(Boolean), ...(fromLinks as string[])])];
  if (!ids.length) throw new AppError("Cochez au moins un produit ou collez un lien AliExpress.");
  if (ids.length > MAX_IMPORT) throw new AppError(`${MAX_IMPORT} produits maximum par import.`);
  const categoryId = str(f, "categoryId") || null;
  if (categoryId && !(await db.category.findUnique({ where: { id: categoryId }, select: { id: true } }))) throw new AppError("Catégorie boutique introuvable.");
  const dupIndex = await loadDuplicateIndex();
  const done: string[] = [];
  const skipped: string[] = [];
  for (const id of ids) {
    try {
      const r = await importAliExpressProduct(supplierId, id, { actorId: user.id, categoryId, dupIndex });
      if (r.status === "imported") {
        done.push(r.name);
        await audit({ actorId: user.id, action: "product.aliexpress_import", entityType: "Product", entityId: r.shopProductId, changes: { aeProductId: id, priceCents: r.priceCents, freightCents: r.freightCents, worstMarginCents: r.worstMarginCents } });
      } else skipped.push(`${id} : ${r.reason}`);
    } catch (e) {
      skipped.push(`${id} : ${aeErrorMessage(e)}`);
    }
  }
  const msg = `${done.length} produit(s) importé(s) en brouillon (étiquette « ae-a-traduire »).${skipped.length ? ` Écartés : ${skipped.join(" · ")}` : ""}`;
  return { message: msg.slice(0, 900), revalidate: [`/admin/fournisseurs/${supplierId}/catalogue-aliexpress`, "/admin/produits"] };
});

export const aeSyncNowAction = adminAction("supplier:write", async (user, f) => {
  const supplierId = str(f, "supplierId");
  await requireAeSupplier(supplierId);
  const { syncAliExpressProducts } = await import("@/modules/suppliers/aliexpress-sync");
  const r = await syncAliExpressProducts({ limit: 40, budgetMs: 90_000, triggeredById: user.id });
  if (r.status === "skipped") return { message: `Synchronisation non lancée : ${r.reason}.` };
  await audit({ actorId: user.id, action: "supplier.aliexpress_sync", entityType: "Supplier", entityId: supplierId, changes: { products: r.products, errors: r.errors } });
  return { message: `${r.products} produit(s) AliExpress vérifié(s) · ${r.priceChanges} prix d'achat modifié(s) · ${r.errors} erreur(s)`, revalidate: [`/admin/fournisseurs/${supplierId}`] };
});

export const aeOrderModeAction = adminAction("settings:write", async (user, f) => {
  const supplierId = str(f, "supplierId");
  const mode = str(f, "orderMode");
  if (mode !== "off" && mode !== "live_unpaid") throw new AppError("Mode de transmission inconnu.");
  if (mode === "live_unpaid" && str(f, "confirm") !== "OUI") throw new AppError("Pour créer de vraies commandes chez AliExpress, tapez OUI dans la case de confirmation.");
  const current = await getSetting("aliexpress");
  await setSetting("aliexpress", { ...current, orderMode: mode }, user.id);
  await audit({ actorId: user.id, action: "settings.aliexpress_order_mode", entityType: "AppSetting", entityId: "aliexpress", changes: { from: current.orderMode, to: mode } });
  return { message: mode === "off" ? "Transmission des commandes à AliExpress désactivée." : "Transmission activée : commandes créées chez AliExpress sans paiement.", revalidate: [`/admin/fournisseurs/${supplierId}`] };
});

export const aeSettingsAction = adminAction("supplier:write", async (user, f) => {
  const supplierId = str(f, "supplierId");
  const current = await getSetting("aliexpress");
  const allowed = str(f, "allowedShipFrom").toUpperCase().split(/[\s,;]+/).filter((c) => /^[A-Z]{2}$/.test(c));
  if (!allowed.length) throw new AppError("Indiquez au moins un pays d'expédition (ex. ES, FR, PL).");
  const next = await setSetting("aliexpress", { ...current, allowedShipFrom: [...new Set(allowed)], maxDeliveryDays: Number(str(f, "maxDeliveryDays")) || current.maxDeliveryDays, syncEnabled: bool(f, "syncEnabled") }, user.id);
  await audit({ actorId: user.id, action: "settings.aliexpress", entityType: "AppSetting", entityId: "aliexpress", changes: { before: current, after: next } });
  return { message: "Réglages AliExpress enregistrés", revalidate: [`/admin/fournisseurs/${supplierId}`] };
});

/** Active ou désactive un fournisseur, sans effet sur les autres (synchros et imports de l'autre continuent). */
export const supplierToggleAction = adminAction("supplier:write", async (user, f) => {
  const supplierId = str(f, "supplierId");
  const enable = str(f, "enable") === "1";
  const s = await db.supplier.update({ where: { id: supplierId }, data: { isEnabled: enable } });
  await audit({ actorId: user.id, action: "supplier.update", entityType: "Supplier", entityId: s.id, changes: { isEnabled: enable } });
  return { message: `${s.name} ${enable ? "activé" : "désactivé"}.`, revalidate: ["/admin/fournisseurs", `/admin/fournisseurs/${s.id}`] };
});
