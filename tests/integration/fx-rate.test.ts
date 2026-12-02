import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { resetDb } from "./helpers";
import { decideFxUpdate, parseEcbUsdToEur, refreshUsdToEurRate } from "@/modules/suppliers/fx-rate";
import { getSetting } from "@/modules/settings/service";

const ecb = (usd: string, date = "2026-12-01") => `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">
  <gesmes:subject>Reference rates</gesmes:subject>
  <Cube><Cube time='${date}'><Cube currency='USD' rate='${usd}'/><Cube currency='JPY' rate='161.50'/></Cube></Cube>
</gesmes:Envelope>`;
const fetcher = (body: string, status = 200) => async () => new Response(body, { status });
const read = async () => (await db.appSetting.findUniqueOrThrow({ where: { key: "cj" } })).value as Record<string, unknown>;

beforeEach(async () => {
  await resetDb();
  await db.appSetting.create({ data: { key: "cj", value: { usdToEurRate: 0.92, rateUpdatedAt: "2026-11-01T00:00:00.000Z" } } });
});

describe("taux USD → EUR (BCE)", () => {
  it("lit le cours USD de la BCE et l'inverse", () => {
    expect(parseEcbUsdToEur(ecb("1.0870"))).toEqual({ rate: 0.92, date: "2026-12-01" });
    expect(parseEcbUsdToEur(ecb("1.1600")).rate).toBe(0.8621);
    expect(() => parseEcbUsdToEur("<html>maintenance</html>")).toThrow();
  });

  it("applique les garde-fous : intervalle plausible, saut maximal, seuil minimal", () => {
    expect(decideFxUpdate(null, 0.86)).toEqual({ action: "update", rate: 0.86 });
    expect(decideFxUpdate(0.92, 0.8621)).toEqual({ action: "update", rate: 0.8621 });
    expect(decideFxUpdate(0.92, 0.921).action).toBe("keep");
    expect(decideFxUpdate(0.92, 0.7).action).toBe("reject");
    expect(decideFxUpdate(0.92, 3).action).toBe("reject");
  });

  it("met à jour le taux, garde l'ancien pour comparaison et prévient une fois", async () => {
    const r = await refreshUsdToEurRate({ fetcher: fetcher(ecb("1.1600")) });
    expect(r).toMatchObject({ status: "updated", from: 0.92, to: 0.8621 });
    const cj = await getSetting("cj");
    expect(cj).toMatchObject({ usdToEurRate: 0.8621, previousUsdToEurRate: 0.92, rateLastError: null });
    expect(cj.rateSource).toContain("2026-12-01");
    expect(await db.notification.count({ where: { type: "fx_rate_updated" } })).toBe(1);
    // Vérifié il y a moins de 6 h : pas de nouvel appel.
    expect(await refreshUsdToEurRate({ fetcher: async () => { throw new Error("ne doit pas être appelé"); } })).toEqual({ status: "recent" });
  });

  it("repli : en cas d'erreur, le dernier taux reste utilisé et l'erreur est mémorisée", async () => {
    const r = await refreshUsdToEurRate({ fetcher: fetcher("indisponible", 503) });
    expect(r).toMatchObject({ status: "error", rate: 0.92 });
    const v = await read();
    expect(v.usdToEurRate).toBe(0.92);
    expect(String(v.rateLastError)).toContain("503");
    // Taux vieux de plus de 4 jours : une alerte, pas deux dans la même journée.
    expect(await db.notification.count({ where: { type: "fx_rate_stale" } })).toBe(1);
    await refreshUsdToEurRate({ fetcher: fetcher("indisponible", 503), force: true });
    expect(await db.notification.count({ where: { type: "fx_rate_stale" } })).toBe(1);
  });

  it("refuse un taux aberrant sans toucher au taux en place", async () => {
    const r = await refreshUsdToEurRate({ fetcher: fetcher(ecb("1.6000")) });
    expect(r.status).toBe("rejected");
    expect((await read()).usdToEurRate).toBe(0.92);
    expect(await db.notification.count({ where: { type: "fx_rate_rejected" } })).toBe(1);
  });

  it("ne fait rien quand l'administrateur a choisi un taux manuel", async () => {
    await db.appSetting.update({ where: { key: "cj" }, data: { value: { usdToEurRate: 0.9, rateAuto: false } } });
    expect(await refreshUsdToEurRate({ fetcher: fetcher(ecb("1.1600")) })).toEqual({ status: "disabled" });
    expect((await read()).usdToEurRate).toBe(0.9);
  });
});
