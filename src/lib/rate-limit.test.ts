import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db";
import { rateLimit } from "./rate-limit";

describe("rateLimit (base partagée)", () => {
  beforeEach(async () => {
    await db.rateLimit.deleteMany({ where: { key: { startsWith: "app:" } } });
  });

  it("bloque au-delà de la limite et repart à zéro après la fenêtre", async () => {
    const key = `t:${Date.now()}`;
    for (let i = 0; i < 3; i++) expect((await rateLimit(key, 3, 60)).ok).toBe(true);
    expect((await rateLimit(key, 3, 60)).ok).toBe(false);
    // Fenêtre expirée : on simule le passage du temps en reculant le début de fenêtre.
    await db.rateLimit.update({ where: { key: `app:rl:${key}` }, data: { lastRequest: BigInt(Date.now() - 61_000) } });
    expect((await rateLimit(key, 3, 60)).ok).toBe(true);
  });

  it("compteur commun à des appels concurrents (pas de contournement par parallélisme)", async () => {
    const key = `c:${Date.now()}`;
    const results = await Promise.all(Array.from({ length: 10 }, () => rateLimit(key, 5, 60)));
    expect(results.filter((r) => r.ok)).toHaveLength(5);
  });
});
