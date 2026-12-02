import { describe, expect, it } from "vitest";
import { parseParisLocal, toParisLocal } from "./paris-time";

describe("heure de Paris", () => {
  it("interprète la saisie à l'heure de Paris (hiver et été)", () => {
    expect(parseParisLocal("2026-12-24T18:00")!.toISOString()).toBe("2026-12-24T17:00:00.000Z");
    expect(parseParisLocal("2026-07-14T10:30")!.toISOString()).toBe("2026-07-14T08:30:00.000Z");
    expect(parseParisLocal("")).toBeNull();
  });
  it("aller-retour", () => {
    expect(toParisLocal(new Date("2026-12-24T17:00:00Z"))).toBe("2026-12-24T18:00");
    expect(toParisLocal(parseParisLocal("2026-03-29T03:30"))).toBe("2026-03-29T03:30");
  });
});
