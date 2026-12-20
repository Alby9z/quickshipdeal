import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { audit } from "./service";

/**
 * Corbeille du journal d'audit.
 *
 * - « Mettre à la corbeille » masque la ligne du journal (deletedAt) : réversible, rien n'est effacé.
 *   Les calculs internes (imports CJ, marges, verrous, newsletter) continuent de lire ces lignes.
 * - « Supprimer définitivement » n'est possible que depuis la corbeille, et jamais pour les lignes
 *   dont le site a besoin pour fonctionner (PROTECTED_PREFIXES) ni pour les traces de la corbeille elle-même.
 * - Chaque opération laisse une trace « audit.* » dans le journal.
 */
export const PROTECTED_PREFIXES = ["supplier.cj_", "price.freight_estimate", "newsletter.campaign_", "audit."] as const;

export const isProtectedAction = (action: string) => PROTECTED_PREFIXES.some((p) => action.startsWith(p));

/** Filtre Prisma excluant les lignes protégées (suppression définitive impossible). */
export const notProtected: Prisma.AuditLogWhereInput = {
  NOT: PROTECTED_PREFIXES.map((p) => ({ action: { startsWith: p } })),
};

const MAX_BULK = 5000;

function cleanIds(ids: string[]) {
  const out = [...new Set(ids.map((i) => i.trim()).filter(Boolean))];
  if (out.length === 0) throw new AppError("Aucune ligne sélectionnée");
  if (out.length > MAX_BULK) throw new AppError(`Trop de lignes à la fois (maximum ${MAX_BULK}).`);
  return out;
}

/** Met des lignes à la corbeille (par identifiants, ou toutes celles d'un filtre du journal). */
export async function trashAuditLogs(actorId: string, sel: { ids?: string[]; where?: Prisma.AuditLogWhereInput }) {
  const where: Prisma.AuditLogWhereInput = sel.ids ? { id: { in: cleanIds(sel.ids) } } : { ...(sel.where ?? {}) };
  const scope: Prisma.AuditLogWhereInput = { AND: [where, { deletedAt: null }] };
  const total = await db.auditLog.count({ where: scope });
  if (total === 0) throw new AppError("Aucune ligne à mettre à la corbeille");
  if (total > MAX_BULK) throw new AppError(`${total} lignes correspondent : affinez le filtre (maximum ${MAX_BULK} à la fois).`);
  const ids = (await db.auditLog.findMany({ where: scope, select: { id: true } })).map((r) => r.id);
  const { count } = await db.auditLog.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date(), deletedById: actorId } });
  await audit({ actorId, action: "audit.trash", entityType: "AuditLog", changes: { count, ids: ids.slice(0, 200) } });
  return count;
}

/** Restaure des lignes de la corbeille (toutes si aucun identifiant). */
export async function restoreAuditLogs(actorId: string, ids?: string[]) {
  const where: Prisma.AuditLogWhereInput = { deletedAt: { not: null }, ...(ids ? { id: { in: cleanIds(ids) } } : {}) };
  const { count } = await db.auditLog.updateMany({ where, data: { deletedAt: null, deletedById: null } });
  if (count === 0) throw new AppError("Rien à restaurer");
  await audit({ actorId, action: "audit.restore", entityType: "AuditLog", changes: { count, ids: ids?.slice(0, 200) ?? "toute la corbeille" } });
  return count;
}

/**
 * Supprime définitivement des lignes DÉJÀ dans la corbeille (toutes si aucun identifiant = vider la corbeille).
 * Les lignes protégées restent dans la corbeille ; le nombre ignoré est renvoyé.
 */
export async function purgeAuditLogs(actorId: string, ids?: string[]) {
  const base: Prisma.AuditLogWhereInput = { deletedAt: { not: null }, ...(ids ? { id: { in: cleanIds(ids) } } : {}) };
  const [deletable, kept] = await Promise.all([
    db.auditLog.findMany({ where: { AND: [base, notProtected] }, select: { id: true, action: true } }),
    db.auditLog.count({ where: { AND: [base, { NOT: notProtected }] } }),
  ]);
  if (deletable.length === 0) {
    throw new AppError(kept > 0 ? "Ces lignes sont utilisées par le site (imports CJ, marges, newsletter, traces de la corbeille) : elles peuvent rester dans la corbeille mais pas être supprimées définitivement." : "Rien à supprimer");
  }
  const { count } = await db.auditLog.deleteMany({ where: { id: { in: deletable.map((d) => d.id) }, deletedAt: { not: null } } });
  const actions = [...new Set(deletable.map((d) => d.action))].slice(0, 50);
  await audit({ actorId, action: "audit.purge", entityType: "AuditLog", changes: { count, kept, actions } });
  return { count, kept };
}

/** Filtre du journal (recherche + origine), partagé par la page et l'action « tout mettre à la corbeille ». */
export function journalWhere(q: string | undefined, origin: string): Prisma.AuditLogWhereInput {
  return {
    ...(q ? { OR: [{ action: { contains: q } }, { entityType: { contains: q, mode: "insensitive" } }, { entityId: q }] } : {}),
    ...(origin === "humain" ? { actorId: { not: null } } : origin === "systeme" ? { actorId: null } : {}),
  };
}
