import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { cjRequest, CjApiError, renewCjToken } from "@/integrations/cj/client";

// Clé de test fictive : aucun appel réseau réel, fetch est simulé.
process.env.CJ_API_KEY = "CJ0000000@api@test-key";

type Call = { url: string; body: unknown; token: string | null };
let calls: Call[] = [];

function mockFetch(handler: (url: URL, body: unknown, token: string | null) => unknown) {
  vi.stubGlobal("fetch", async (input: URL | string, init?: RequestInit) => {
    const url = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const token = new Headers(init?.headers).get("CJ-Access-Token");
    calls.push({ url: url.pathname, body, token });
    return new Response(JSON.stringify(handler(url, body, token)), { status: 200, headers: { "Content-Type": "application/json" } });
  });
}

const ok = (data: unknown) => ({ code: 200, result: true, message: "Success", data });
const future = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

beforeEach(async () => {
  calls = [];
  await db.integrationToken.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());

describe("client CJ", () => {
  it("obtient un jeton avec la seule clé API, le stocke puis le réutilise", async () => {
    mockFetch((url) =>
      url.pathname.endsWith("/authentication/getAccessToken")
        ? ok({ openId: 42, accessToken: "tok-1", accessTokenExpiryDate: future(180), refreshToken: "ref-1", refreshTokenExpiryDate: future(180) })
        : ok([{ categoryFirstName: "Home" }]),
    );
    await cjRequest("/product/getCategory");
    await cjRequest("/product/getCategory");
    expect(calls.map((c) => c.url)).toEqual(["/api2.0/v1/authentication/getAccessToken", "/api2.0/v1/product/getCategory", "/api2.0/v1/product/getCategory"]);
    expect(calls[0]?.body).toEqual({ apiKey: "CJ0000000@api@test-key" });
    expect(calls[1]?.token).toBe("tok-1");
    const stored = await db.integrationToken.findUniqueOrThrow({ where: { provider: "cjdropshipping" } });
    expect(stored.accountId).toBe("42");
  });

  it("renouvelle un jeton expiré avec le jeton de rafraîchissement", async () => {
    await db.integrationToken.create({ data: { provider: "cjdropshipping", accessToken: "old", accessTokenExpiresAt: new Date(Date.now() - 1000), refreshToken: "ref-1", refreshTokenExpiresAt: new Date(future(30)) } });
    mockFetch((url) => (url.pathname.endsWith("/refreshAccessToken") ? ok({ accessToken: "tok-2", accessTokenExpiryDate: future(180), refreshToken: "ref-2", refreshTokenExpiryDate: future(180) }) : ok([])));
    await cjRequest("/product/getCategory");
    expect(calls[0]).toMatchObject({ url: "/api2.0/v1/authentication/refreshAccessToken", body: { refreshToken: "ref-1" } });
    expect(calls[1]?.token).toBe("tok-2");
  });

  it("redemande un jeton une seule fois si CJ refuse celui en base", async () => {
    await db.integrationToken.create({ data: { provider: "cjdropshipping", accessToken: "revoked", accessTokenExpiresAt: new Date(future(10)) } });
    mockFetch((url, _b, token) => {
      if (url.pathname.endsWith("/getAccessToken")) return ok({ accessToken: "fresh", accessTokenExpiryDate: future(180) });
      return token === "revoked" ? { code: 1600001, result: false, message: "Authentication failed", data: null } : ok([]);
    });
    await cjRequest("/product/getCategory");
    expect(calls.map((c) => c.token)).toEqual(["revoked", null, "fresh"]);
  });

  it("remonte le message et le code d'erreur CJ", async () => {
    mockFetch((url) => (url.pathname.endsWith("/getAccessToken") ? { code: 1601000, result: false, message: "User not find", data: null } : ok([])));
    const err = await cjRequest("/product/getCategory").catch((e) => e);
    expect(err).toBeInstanceOf(CjApiError);
    expect(err).toMatchObject({ code: 1601000, message: "User not find" });
  });

  it("un nouveau jeton refusé ne supprime pas le jeton qui fonctionnait", async () => {
    await db.integrationToken.create({ data: { provider: "cjdropshipping", accessToken: "working", accessTokenExpiresAt: new Date(future(100)) } });
    mockFetch(() => ({ code: 1600200, result: false, message: "Too Many Requests", data: null }));
    await expect(renewCjToken()).rejects.toBeInstanceOf(CjApiError);
    const stored = await db.integrationToken.findUniqueOrThrow({ where: { provider: "cjdropshipping" } });
    expect(stored.accessToken).toBe("working");
  });
});

describe("client CJ : jetons chiffrés en base", () => {
  it("stocke les jetons chiffrés, jamais en clair, et les relit correctement", async () => {
    mockFetch((url) =>
      url.pathname.endsWith("/getAccessToken")
        ? ok({ openId: 7, accessToken: "tok-secret", accessTokenExpiryDate: future(180), refreshToken: "ref-secret", refreshTokenExpiryDate: future(180) })
        : ok([]),
    );
    await cjRequest("/product/getCategory");
    const stored = await db.integrationToken.findUniqueOrThrow({ where: { provider: "cjdropshipping" } });
    expect(stored.accessToken.startsWith("enc:v1:")).toBe(true);
    expect(stored.refreshToken?.startsWith("enc:v1:")).toBe(true);
    expect(stored.accessToken).not.toContain("tok-secret");
    expect(stored.refreshToken).not.toContain("ref-secret");
    await cjRequest("/product/getCategory");
    expect(calls.map((c) => c.token)).toEqual([null, "tok-secret", "tok-secret"]);
  });

  it("lit un ancien jeton en clair puis le rechiffre sur place", async () => {
    await db.integrationToken.create({ data: { provider: "cjdropshipping", accessToken: "legacy", accessTokenExpiresAt: new Date(future(10)), refreshToken: "legacy-ref", refreshTokenExpiresAt: new Date(future(30)) } });
    mockFetch(() => ok([]));
    await cjRequest("/product/getCategory");
    expect(calls.map((c) => c.token)).toEqual(["legacy"]);
    const stored = await db.integrationToken.findUniqueOrThrow({ where: { provider: "cjdropshipping" } });
    expect(stored.accessToken.startsWith("enc:v1:")).toBe(true);
    expect(stored.refreshToken?.startsWith("enc:v1:")).toBe(true);
    await cjRequest("/product/getCategory");
    expect(calls.map((c) => c.token)).toEqual(["legacy", "legacy"]);
  });

  it("un jeton indéchiffrable (clé changée) est remplacé par une nouvelle authentification", async () => {
    await db.integrationToken.create({ data: { provider: "cjdropshipping", accessToken: "enc:v1:AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAA.AAAA", accessTokenExpiresAt: new Date(future(10)) } });
    mockFetch((url) => (url.pathname.endsWith("/getAccessToken") ? ok({ accessToken: "fresh-2", accessTokenExpiryDate: future(180) }) : ok([])));
    await cjRequest("/product/getCategory");
    expect(calls.map((c) => c.url)).toEqual(["/api2.0/v1/authentication/getAccessToken", "/api2.0/v1/product/getCategory"]);
    expect(calls[1]?.token).toBe("fresh-2");
  });
});
