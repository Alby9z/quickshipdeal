import { describe, expect, it } from "vitest";
import { daysUntilChristmas, isChristmasSeason } from "./christmas";

const on = { christmasEnabled: true, christmasStart: "12-01", christmasEnd: "12-26" };

describe("saison de Noël", () => {
  it("active du 1er au 26 décembre (heure de Paris)", () => {
    expect(isChristmasSeason(on, new Date("2026-12-13T12:00:00Z"))).toBe(true);
    expect(isChristmasSeason(on, new Date("2026-11-30T23:30:00Z"))).toBe(true); // 1er décembre 0 h 30 à Paris
    expect(isChristmasSeason(on, new Date("2026-12-26T23:30:00Z"))).toBe(false); // 27 décembre à Paris
    expect(isChristmasSeason(on, new Date("2026-07-01T12:00:00Z"))).toBe(false);
  });
  it("désactivable", () => {
    expect(isChristmasSeason({ ...on, christmasEnabled: false }, new Date("2026-12-13T12:00:00Z"))).toBe(false);
  });
  it("gère une période à cheval sur deux années", () => {
    const s = { ...on, christmasStart: "12-01", christmasEnd: "01-06" };
    expect(isChristmasSeason(s, new Date("2027-01-03T12:00:00Z"))).toBe(true);
    expect(isChristmasSeason(s, new Date("2027-01-10T12:00:00Z"))).toBe(false);
  });
  it("compte les jours avant Noël", () => {
    expect(daysUntilChristmas(new Date("2026-12-13T12:00:00Z"))).toBe(12);
    expect(daysUntilChristmas(new Date("2026-12-25T08:00:00Z"))).toBe(0);
    expect(daysUntilChristmas(new Date("2026-12-27T08:00:00Z"))).toBeNull();
  });
});
