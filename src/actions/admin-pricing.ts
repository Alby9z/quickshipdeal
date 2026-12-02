"use server";

import { adminAction, str } from "@/lib/admin-action";
import { AppError } from "@/lib/errors";
import { getSetting } from "@/modules/settings/service";
import { applyRevision, createRevision, rollbackRevision, setLineSelection } from "@/modules/pricing/revision-service";

const PATHS = ["/admin/prix/revision", "/admin/prix"];

/** Génère une proposition (brouillon) : aucun prix n'est modifié. */
export const createRevisionAction = adminAction("price:write", async (user, f) => {
  const markup = Number(str(f, "markup").replace(",", "."));
  if (!Number.isFinite(markup) || markup < 0 || markup > 200) throw new AppError("Majoration invalide (0 à 200 %).");
  const tax = await getSetting("tax");
  // Régime choisi par l'exploitant le 02/12/2026 : TVA standard. Le formulaire permet de recalculer en franchise.
  const vatBps = str(f, "vat") === "franchise" ? 0 : tax.defaultVatRateBps;
  const r = await createRevision({ markupBps: Math.round(markup * 100), vatBps, note: str(f, "note") || undefined }, user.id);
  return { message: `Proposition générée : ${r.products} produits, ${r.lines} lignes. Aucun prix n'a été modifié.`, revalidate: PATHS };
});

export const selectLinesAction = adminAction("price:write", async (_user, f) => {
  const ids = f.getAll("lineIds").map(String);
  const r = await setLineSelection(str(f, "revisionId"), ids, str(f, "selected") === "1");
  return { message: `${r.count} ligne(s) mise(s) à jour`, revalidate: PATHS };
});

export const applyRevisionAction = adminAction("price:write", async (user, f) => {
  if (str(f, "confirm") !== "APPLIQUER") throw new AppError("Tapez APPLIQUER pour confirmer.");
  const r = await applyRevision(str(f, "revisionId"), user.id);
  const auto = r.autoMarginDisabled.length ? ` Marge automatique désactivée pour : ${r.autoMarginDisabled.join(", ")}.` : "";
  return { message: `${r.applied} prix appliqués, ${r.skipped.length} ignorés.${auto}`, revalidate: PATHS };
});

export const rollbackRevisionAction = adminAction("price:write", async (user, f) => {
  const r = await rollbackRevision(str(f, "revisionId"), user.id);
  return { message: `${r.restored} anciens prix restaurés, ${r.skipped.length} ignorés (prix modifiés depuis).`, revalidate: PATHS };
});
