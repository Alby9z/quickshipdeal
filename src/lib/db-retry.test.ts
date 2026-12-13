import { describe, expect, it, vi } from "vitest";
import { isRetryableDbError, prismaErrorCode, withConnectionParams, withDbRetry } from "./db-retry";

const err = (code: string, message = "x") => Object.assign(new Error(message), { code });
const noSleep = () => Promise.resolve();

describe("reprise des erreurs de connexion Neon", () => {
  it("reconnaît les codes, y compris l'erreur d'initialisation sans code", () => {
    expect(prismaErrorCode(err("P1017"))).toBe("P1017");
    expect(prismaErrorCode(new Error("Timed out fetching a new connection from the connection pool."))).toBe("P2024");
    expect(prismaErrorCode(new Error("autre"))).toBeUndefined();
  });

  it("P2024 / P1001 : toute opération est rejouée (rien n'est parti)", () => {
    expect(isRetryableDbError(err("P2024"), "create")).toBe(true);
    expect(isRetryableDbError(err("P1001"), "update")).toBe(true);
  });

  it("P1017 : seulement les lectures", () => {
    expect(isRetryableDbError(err("P1017"), "findMany")).toBe(true);
    expect(isRetryableDbError(err("P1017"), "count")).toBe(true);
    expect(isRetryableDbError(err("P1017"), "create")).toBe(false);
    expect(isRetryableDbError(err("P1017"), "upsert")).toBe(false);
    expect(isRetryableDbError(err("P1017"), "$queryRaw", { strings: ["SELECT 1"] })).toBe(true);
    expect(isRetryableDbError(err("P1017"), "$executeRaw", { strings: ["SELECT 1"] })).toBe(false);
    expect(isRetryableDbError(err("P1017"), "$queryRaw", { strings: ["UPDATE t SET a = ", " RETURNING *"] })).toBe(false);
  });

  it("les erreurs métier (contrainte unique…) ne sont jamais rejouées", () => {
    expect(isRetryableDbError(err("P2002"), "findMany")).toBe(false);
  });

  it("rejoue puis réussit ; abandonne après les essais prévus", async () => {
    const run = vi.fn().mockRejectedValueOnce(err("P1017")).mockResolvedValueOnce("ok");
    await expect(withDbRetry(run, "findFirst", undefined, { sleep: noSleep })).resolves.toBe("ok");
    expect(run).toHaveBeenCalledTimes(2);

    const always = vi.fn().mockRejectedValue(err("P2024"));
    await expect(withDbRetry(always, "create", undefined, { sleep: noSleep, delays: [1, 1] })).rejects.toThrow();
    expect(always).toHaveBeenCalledTimes(3);

    const write = vi.fn().mockRejectedValue(err("P1017"));
    await expect(withDbRetry(write, "create", undefined, { sleep: noSleep })).rejects.toThrow();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("paramètres de connexion : attente du pool > délai de connexion, valeurs existantes conservées", () => {
    const u = new URL(withConnectionParams("postgresql://u:p@h/db?sslmode=require")!);
    expect(u.searchParams.get("connect_timeout")).toBe("15");
    expect(u.searchParams.get("pool_timeout")).toBe("20");
    expect(withConnectionParams("postgresql://u:p@h/db?pool_timeout=5")).toBe("postgresql://u:p@h/db?pool_timeout=5&connect_timeout=15");
    expect(withConnectionParams(undefined)).toBeUndefined();
  });
});
