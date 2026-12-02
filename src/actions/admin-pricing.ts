"use server";

import { adminAction, str } from "@/lib/admin-action";
import { AppError } from "@/lib/errors";
import { getSetting } from "@/modules/settings/service";
import { parseEuros } from "@/lib/money";
import { applyRevision, createRevision, editLinePrice, rollbackRevision, setCategorySelection, setLineSelection } from "@/modules/pricing/revision-service";

const PATHS = ["/admin/prix/revision", "/admin/prix"];

/** Génère une proposition (brouillon) : aucun prix n'est modifié. */
export const createRevisionAction = adminAction("price:write", async (user, f) => {
  const markup = Number(str(f, "markup").replace(",", "."));
  if (!Number.isFinite(markup) || markup < 0 || markup > 200) throw new AppError("Majoration invalide (0 à 200 %).");
  const tax = await getSetting("tax");
  // Régime à confirmer avec le comptable : chaque version calcule le régime choisi ET simule l'autre (TVA 20 % / franchise).
  const vatBps = str(f, "vat") === "franchise" ? 0 : tax.defaultVatRateBps;
  const r = await createRevision({ markupBps: Math.round(markup * 100), vatBps, altVatBps: vatBps === 0 ? tax.defaultVatRateBps : 0, note: str(f, "note") || undefined }, user.id);
  return { message: `Version générée : ${r.products} produits, ${r.lines} lignes (variantes comprises). Aucun prix n'a été modifié.`, revalidate: PATHS };
});

export const selectLinesAction = adminAction("price:write", async (_user, f) => {
  const ids = f.getAll("lineIds").map(String);
  const r = await setLineSelection(str(f, "revisionId"), ids, str(f, "selected") === "1");
  return { message: `${r.count} ligne(s) mise(s) à jour`, revalidate: PATHS };
});

export const selectCategoryAction = adminAction("price:write", async (_user, f) => {
  const r = await setCategorySelection(str(f, "revisionId"), str(f, "category"), str(f, "selected") === "1");
  return { message: `${r.count} ligne(s) de la catégorie mise(s) à jour (les lignes « à vérifier » restent exclues)`, revalidate: PATHS };
});

/** Modification manuelle d'un prix proposé (refusée si vente à perte). */
export const editLineAction = adminAction("price:write", async (user, f) => {
  let cents: number;
  try {
    cents = parseEuros(str(f, "price"));
  } catch {
    throw new AppError("Prix invalide.");
  }
  const r = await editLinePrice(str(f, "revisionId"), str(f, "lineId"), cents, user.id);
  return { message: `Proposition modifiée (${r.updated} ligne(s), variantes au même prix comprises).`, revalidate: PATHS };
});

export const applyRevisionAction = adminAction("price:write", async (user, f) => {
  if (str(f, "confirm") !== "APPLIQUER") throw new AppError("Tapez APPLIQUER pour confirmer.");
  const r = await applyRevision(str(f, "revisionId"), user.id);
  return { message: `${r.applied} prix appliqués, ${r.skipped.length} ignorés.`, revalidate: PATHS };
});

export const rollbackRevisionAction = adminAction("price:write", async (user, f) => {
  const r = await rollbackRevision(str(f, "revisionId"), user.id);
  return { message: `${r.restored} anciens prix restaurés, ${r.skipped.length} ignorés (prix modifiés depuis).`, revalidate: PATHS };
});
