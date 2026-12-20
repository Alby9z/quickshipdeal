import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { purgeAuditLogs, restoreAuditLogs, trashAuditLogs } from "@/modules/audit/trash";
import { makeStaff, resetDb } from "./helpers";

beforeEach(resetDb);

const log = (action: string, actorId: string | null = null) => db.auditLog.create({ data: { action, entityType: "Test", actorId } });

describe("Corbeille du journal d'audit", () => {
  it("met à la corbeille sans effacer, puis restaure", async () => {
    const staff = await makeStaff();
    const a = await log("product.update", staff.id);
    expect(await trashAuditLogs(staff.id, { ids: [a.id] })).toBe(1);
    const trashed = await db.auditLog.findUniqueOrThrow({ where: { id: a.id } });
    expect(trashed.deletedAt).not.toBeNull();
    expect(trashed.deletedById).toBe(staff.id);
    expect(await db.auditLog.count({ where: { action: "audit.trash" } })).toBe(1);
    expect(await restoreAuditLogs(staff.id, [a.id])).toBe(1);
    expect((await db.auditLog.findUniqueOrThrow({ where: { id: a.id } })).deletedAt).toBeNull();
  });

  it("met à la corbeille tout un filtre (origine système uniquement)", async () => {
    const staff = await makeStaff();
    await log("supplier.cj_margin_check");
    await log("supplier.cj_margin_check");
    const human = await log("product.update", staff.id);
    expect(await trashAuditLogs(staff.id, { where: { actorId: null } })).toBe(2);
    expect((await db.auditLog.findUniqueOrThrow({ where: { id: human.id } })).deletedAt).toBeNull();
  });

  it("supprime définitivement seulement depuis la corbeille et garde les lignes protégées", async () => {
    const staff = await makeStaff();
    const plain = await log("product.update", staff.id);
    const notTrashed = await log("order.refund", staff.id);
    const cj = await log("supplier.cj_curated_item");
    await trashAuditLogs(staff.id, { ids: [plain.id, cj.id] });
    const r = await purgeAuditLogs(staff.id);
    expect(r).toEqual({ count: 1, kept: 1 });
    expect(await db.auditLog.findUnique({ where: { id: plain.id } })).toBeNull();
    expect(await db.auditLog.findUnique({ where: { id: notTrashed.id } })).not.toBeNull();
    expect((await db.auditLog.findUniqueOrThrow({ where: { id: cj.id } })).deletedAt).not.toBeNull();
    await expect(purgeAuditLogs(staff.id, [cj.id])).rejects.toThrow(/utilisées par le site/);
    await expect(purgeAuditLogs(staff.id, [notTrashed.id])).rejects.toThrow(/Rien à supprimer/);
    expect(await db.auditLog.count({ where: { action: "audit.purge" } })).toBe(1);
  });
});
