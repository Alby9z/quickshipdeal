"use server";

import { adminAction, str } from "@/lib/admin-action";
import { AppError } from "@/lib/errors";
import { journalWhere, purgeAuditLogs, restoreAuditLogs, trashAuditLogs } from "@/modules/audit/trash";

// Corbeille du journal d'audit : réservée aux super administrateurs (permission « user:write »).
const PERM = "user:write" as const;
const ids = (f: FormData) => f.getAll("id").filter((v): v is string => typeof v === "string" && v.trim() !== "");
const REVALIDATE = ["/admin/audit"];

export const auditTrashAction = adminAction(PERM, async (user, f) => {
  const sel = ids(f);
  if (sel.length === 0) throw new AppError("Aucune ligne sélectionnée");
  const n = await trashAuditLogs(user.id, { ids: sel });
  return { message: `${n} ligne(s) mise(s) à la corbeille`, revalidate: REVALIDATE };
});

export const auditTrashFilteredAction = adminAction(PERM, async (user, f) => {
  const origin = str(f, "origine");
  const n = await trashAuditLogs(user.id, { where: journalWhere(str(f, "q") || undefined, origin === "humain" || origin === "systeme" ? origin : "") });
  return { message: `${n} ligne(s) mise(s) à la corbeille`, revalidate: REVALIDATE };
});

export const auditRestoreAction = adminAction(PERM, async (user, f) => {
  const sel = ids(f);
  const n = await restoreAuditLogs(user.id, sel.length ? sel : undefined);
  return { message: `${n} ligne(s) restaurée(s)`, revalidate: REVALIDATE };
});

export const auditPurgeAction = adminAction(PERM, async (user, f) => {
  const sel = ids(f);
  const { count, kept } = await purgeAuditLogs(user.id, sel.length ? sel : undefined);
  return { message: `${count} ligne(s) supprimée(s) définitivement${kept ? ` · ${kept} ligne(s) protégée(s) conservée(s)` : ""}`, revalidate: REVALIDATE };
});
