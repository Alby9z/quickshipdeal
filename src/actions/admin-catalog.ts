"use server";

import { after } from "next/server";
import { adminAction, str } from "@/lib/admin-action";
import { AppError } from "@/lib/errors";
import { db } from "@/lib/db";
import { audit } from "@/modules/audit/service";
import { getSetting, setSetting } from "@/modules/settings/service";
import { refreshCategoryImages } from "@/modules/catalog/category-images";
import { runDiscovery } from "@/modules/suppliers/cj-discovery";

/** Mots-clés CJ d'une sous-catégorie (anglais, séparés par des virgules ou des retours à la ligne). */
export const saveCategoryKeywordsAction = adminAction("category:write", async (user, f) => {
  const slug = str(f, "slug");
  if (!(await db.category.findUnique({ where: { slug }, select: { id: true } }))) throw new AppError("Catégorie introuvable");
  const keywords = [...new Set(str(f, "keywords").split(/[,\n]/).map((k) => k.trim().toLowerCase()).filter((k) => k.length >= 2))].slice(0, 20);
  const catalog = await getSetting("catalog");
  const cjKeywords = { ...catalog.cjKeywords };
  if (keywords.length) cjKeywords[slug] = keywords;
  else delete cjKeywords[slug]; // retour aux mots-clés proposés par défaut
  await setSetting("catalog", { ...catalog, cjKeywords }, user.id);
  await audit({ actorId: user.id, action: "catalog.cj_keywords", entityType: "Category", changes: { slug, keywords } });
  return { message: keywords.length ? "Mots-clés enregistrés" : "Mots-clés par défaut rétablis", revalidate: ["/admin/categories"] };
});

/** Objectif de produits par sous-catégorie et fourchette de prix d'achat CJ acceptée. */
export const saveCatalogSettingsAction = adminAction("category:write", async (user, f) => {
  const catalog = await getSetting("catalog");
  const num = (k: string) => Number(str(f, k).replace(",", "."));
  const next = { ...catalog, targetPerCategory: Math.round(num("targetPerCategory")), minCostUsd: num("minCostUsd"), maxCostUsd: num("maxCostUsd") };
  if (!(next.minCostUsd < next.maxCostUsd)) throw new AppError("Le prix d'achat minimal doit être inférieur au maximal.");
  await setSetting("catalog", next, user.id);
  await audit({ actorId: user.id, action: "catalog.settings", entityType: "AppSetting", changes: { targetPerCategory: next.targetPerCategory, minCostUsd: next.minCostUsd, maxCostUsd: next.maxCostUsd } });
  return { message: "Réglages du catalogue enregistrés", revalidate: ["/admin/categories"] };
});

/**
 * Recherche de produits chez CJ pour une sous-catégorie (ou toutes) : lecture seule chez CJ,
 * import contrôlé en BROUILLON (marge, transport, stock). Aucune commande, aucun paiement.
 */
export const enrichFromCjAction = adminAction("product:write", async (user, f) => {
  const slug = str(f, "slug") || null;
  const supplier = await db.supplier.findFirst({ where: { type: "CJDROPSHIPPING", deletedAt: null, isEnabled: true }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!supplier) throw new AppError("Aucun fournisseur CJdropshipping actif.");
  const running = await db.auditLog.findFirst({ where: { action: "supplier.cj_discovery_run", entityId: supplier.id, createdAt: { gt: new Date(Date.now() - 280_000) } } });
  if (running) throw new AppError("Une recherche CJ est déjà en cours. Réessayez dans quelques minutes.");
  await audit({ actorId: user.id, action: "supplier.cj_discovery_run", entityType: "Supplier", entityId: supplier.id, changes: { phase: "start", budgetMs: 240_000, only: slug } });
  after(async () => {
    const r = await runDiscovery(supplier.id, 240_000, slug);
    await audit({ actorId: user.id, action: "supplier.cj_discovery_done", entityType: "Supplier", entityId: supplier.id, changes: r });
  });
  return { message: "Recherche lancée : les produits retenus arrivent en brouillon (Produits → filtre Brouillons) dans les prochaines minutes." };
});

export const refreshCategoryImagesAction = adminAction("category:write", async (user) => {
  const r = await refreshCategoryImages(true);
  await audit({ actorId: user.id, action: "catalog.category_images", entityType: "Category", changes: r });
  return { message: `${r.updated} vignette(s) mise(s) à jour`, revalidate: ["/admin/categories", "/"] };
});
