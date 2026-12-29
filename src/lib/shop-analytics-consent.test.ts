import { describe, expect, it } from "vitest";
import { analyticsLocation, analyticsPath, CONSENT_TTL, CONSENT_VERSION, parseConsent } from "./shop-analytics-consent";

const now = Date.parse("2026-12-25T13:00:00Z");
const valid = { necessary: true, analytics: true, marketing: false, at: new Date(now).toISOString(), version: CONSENT_VERSION };
const cookie = (v: unknown) => "other=1; qsd_consent=" + encodeURIComponent(JSON.stringify(v));

describe("GA4 QuickShipDeals", () => {
  it("requires renewed, valid explicit consent", () => {
    expect(parseConsent("", now)).toBeNull();
    expect(parseConsent(cookie({ ...valid, version: 1 }), now)).toBeNull();
    expect(parseConsent(cookie({ ...valid, at: new Date(now - CONSENT_TTL * 1000).toISOString() }), now)).toBeNull();
    expect(parseConsent(cookie({ ...valid, analytics: "true" }), now)).toBeNull();
    expect(parseConsent(cookie(valid), now)?.analytics).toBe(true);
    expect(parseConsent(cookie({ ...valid, analytics: false }), now)?.analytics).toBe(false);
  });
  it("restricts page paths and deployment host", () => {
    expect(analyticsLocation("www.quickshipdeals.com", "/produit/test")).toBe("https://www.quickshipdeals.com/produit/test");
    expect(analyticsLocation("localhost", "/")).toBeNull();
    expect(analyticsLocation("preview.vercel.app", "/")).toBeNull();
    for (const path of ["/admin", "/commande", "/commande/confirmation", "/suivi-commande", "/compte/profil", "/facture/a/secret/1", "/newsletter/confirmation", "/recherche", "/produit/test?email=x"]) expect(analyticsPath(path)).toBeNull();
  });
});