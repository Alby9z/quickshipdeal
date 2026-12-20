import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
const { isProtectedAction, journalWhere } = await import("./trash");

describe("corbeille du journal d'audit", () => {
  it("protège les lignes utilisées par le site et les traces de la corbeille", () => {
    for (const a of ["supplier.cj_curated_item", "supplier.cj_margin_check", "price.freight_estimate", "newsletter.campaign_auto", "audit.purge", "audit.trash"]) {
      expect(isProtectedAction(a)).toBe(true);
    }
  });
  it("laisse supprimer définitivement les actions ordinaires", () => {
    for (const a of ["product.update", "order.refund", "settings.update", "supplier.update"]) expect(isProtectedAction(a)).toBe(false);
  });
  it("reprend les filtres du journal", () => {
    expect(journalWhere(undefined, "")).toEqual({});
    expect(journalWhere(undefined, "humain")).toEqual({ actorId: { not: null } });
    expect(journalWhere("x", "systeme")).toMatchObject({ actorId: null, OR: expect.any(Array) });
  });
});
