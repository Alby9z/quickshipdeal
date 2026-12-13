import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { acquireLease, releaseLease, withLease } from "@/lib/lease";
import { dashboardKpis, resolvePeriod, revenueSeries, topProducts } from "@/modules/analytics/service";
import { launchChecklist } from "@/modules/settings/service";
import { integrationReport, stripeKeyMode } from "@/lib/env";
import { makePendingOrder, resetDb } from "./helpers";

beforeEach(resetDb);

describe("Statistiques : commandes de test exclues", () => {
  it("ne compte ni le CA, ni les commandes, ni les produits d'une commande de test", async () => {
    const { order: real } = await makePendingOrder();
    const { order: test } = await makePendingOrder();
    const paidAt = new Date();
    await db.order.update({ where: { id: real.id }, data: { status: "PAID", paymentStatus: "SUCCEEDED", paidAt } });
    await db.order.update({ where: { id: test.id }, data: { status: "PAID", paymentStatus: "SUCCEEDED", paidAt, isTest: true } });
    const period = resolvePeriod("30d");
    const k = await dashboardKpis(period);
    expect(k.paidOrders).toBe(1);
    expect(k.revenueGrossCents).toBe(real.totalCents);
    expect(k.ordersCount).toBe(1);
    expect(k.pending).toBe(1);
    const series = await revenueSeries(period);
    expect(series.reduce((a, s) => a + s.orders, 0)).toBe(1);
    const top = await topProducts(period);
    expect(top).toHaveLength(1);
  });
});

describe("Bail des tâches planifiées", () => {
  it("refuse une seconde exécution tant que le bail est actif, puis la permet après libération", async () => {
    const a = await acquireLease("maintenance", 60_000);
    expect(a).toBeTruthy();
    expect(await acquireLease("maintenance", 60_000)).toBeNull();
    await releaseLease("maintenance", a!);
    expect(await acquireLease("maintenance", 60_000)).toBeTruthy();
  });

  it("reprend un bail expiré (exécution interrompue)", async () => {
    expect(await acquireLease("x", -1000)).toBeTruthy();
    expect(await acquireLease("x", 60_000)).toBeTruthy();
  });

  it("withLease libère le bail même en cas d'erreur", async () => {
    await expect(withLease("y", 60_000, async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    const r = await withLease("y", 60_000, async () => 42);
    expect(r).toEqual({ skipped: false, result: 42 });
  });

  it("n'exécute pas deux fois en parallèle", async () => {
    let runs = 0;
    const slow = () => withLease("z", 60_000, async () => { runs++; await new Promise((r) => setTimeout(r, 200)); });
    const results = await Promise.all([slow(), slow(), slow()]);
    expect(runs).toBe(1);
    expect(results.filter((r) => r.skipped)).toHaveLength(2);
  });
});

describe("Points à régler avant l'ouverture", () => {
  it("signale l'absence de tarif de livraison actif et les pages obligatoires non publiées", async () => {
    await db.page.create({ data: { key: "terms", title: "CGV", slug: "cgv", content: "x", status: "DRAFT" } });
    const issues = await launchChecklist();
    expect(issues.some((i) => i.includes("Aucun tarif de livraison actif"))).toBe(true);
    expect(issues.some((i) => i.includes("page(s) obligatoire(s) non publiée(s)"))).toBe(true);
  });
});

describe("État des intégrations", () => {
  const saved = { ...process.env };
  afterEach(() => { process.env = { ...saved }; });

  it("lit le mode Stripe au préfixe, sans exposer la clé", () => {
    expect(stripeKeyMode(undefined)).toBeNull();
    expect(stripeKeyMode("sk_live_abc")).toBe("live");
    expect(stripeKeyMode("rk_test_abc")).toBe("test");
    expect(stripeKeyMode("pk_test_abc")).toBe("unknown");
  });

  it("présente R2 et Redis comme facultatifs, sans alerte", () => {
    const r = integrationReport();
    const storage = r.find((l) => l.label === "Stockage R2")!;
    const jobs = r.find((l) => l.label === "Tâches de fond")!;
    expect(storage.state).toBe("optional");
    expect(jobs.state).toBe("ok");
    expect(jobs.text).toBe("Vercel Schedules");
    for (const l of r) expect(JSON.stringify(l)).not.toMatch(/sk_(live|test)_/);
  });
});
