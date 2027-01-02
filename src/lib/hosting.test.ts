import { afterEach, describe, expect, it, vi } from "vitest";
import { onNetlify } from "./hosting";
import { clientIp } from "./rate-limit";

const headers = new Headers({ "x-forwarded-for": "203.0.113.1, 10.0.0.1", "x-nf-client-connection-ip": "198.51.100.7" });

describe("hébergeur et adresse IP du visiteur", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("reconnaît Netlify sans confondre avec Vercel", () => {
    expect(onNetlify({ SITE_ID: "x" })).toBe(true);
    expect(onNetlify({ SITE_ID: "x", VERCEL: "1" })).toBe(false);
    expect(onNetlify({})).toBe(false);
  });
  it("ne croit que l'en-tête écrit par la plateforme en cours", () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("SITE_ID", "");
    expect(clientIp(headers)).toBe("203.0.113.1");
    vi.stubEnv("SITE_ID", "site");
    expect(clientIp(headers)).toBe("198.51.100.7");
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.1" }))).toBe("unknown");
  });
});
