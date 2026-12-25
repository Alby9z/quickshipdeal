import { afterEach, describe, expect, it, vi } from "vitest";
import { CONSENT_VERSION } from "./shop-analytics-consent";

afterEach(() => vi.unstubAllGlobals());

describe("GA4 QuickShipDeals, consentement navigateur simulé", () => {
  it("n'injecte le tag qu'après acceptation et protège les routes et événements", async () => {
    vi.resetModules();
    const browser: { dataLayer?: unknown[]; "ga-disable-G-B5DVF5T085"?: boolean } = {};
    const page = { hostname: "www.quickshipdeals.com", protocol: "https:", pathname: "/produit/test", search: "?email=PRIVATE", href: "https://www.quickshipdeals.com/produit/test?email=PRIVATE" };
    let cookies = "_ga=old";
    const inserted: Array<{ src?: string }> = [];
    const removed: string[] = [];
    vi.stubGlobal("window", browser);
    vi.stubGlobal("location", page);
    vi.stubGlobal("document", {
      get cookie() { return cookies; },
      set cookie(value: string) { removed.push(value); },
      createElement: () => ({}),
      head: { appendChild: (node: { src?: string }) => inserted.push(node) },
    });
    const choice = (analytics: boolean) => "qsd_consent=" + encodeURIComponent(JSON.stringify({
      version: CONSENT_VERSION, necessary: true, analytics, marketing: false, at: new Date().toISOString(),
    }));
    const events = () => (browser.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>)).filter((entry) => entry[0] === "event");
    const { syncShopAnalytics, trackPublicItem } = await import("./shop-analytics");

    syncShopAnalytics();
    expect(inserted).toHaveLength(0);
    expect(browser["ga-disable-G-B5DVF5T085"]).toBe(true);
    cookies = choice(true);
    syncShopAnalytics();
    expect(inserted).toHaveLength(1);
    expect(inserted[0]?.src).toBe("https://www.googletagmanager.com/gtag/js?id=G-B5DVF5T085");
    expect(browser["ga-disable-G-B5DVF5T085"]).toBe(false);
    expect(events()).toHaveLength(1);
    expect(events()[0]?.[1]).toBe("page_view");
    expect(events()[0]?.[2]).toMatchObject({ page_location: "https://www.quickshipdeals.com/produit/test", page_referrer: "" });
    expect(JSON.stringify(browser.dataLayer)).not.toContain("PRIVATE");
    syncShopAnalytics();
    expect(events()).toHaveLength(1);
    expect(trackPublicItem("view_item", "product_123", 1)).toBe(true);
    expect(trackPublicItem("add_to_cart", "product_123", 2)).toBe(true);
    expect(trackPublicItem("add_to_cart", "invalid email@", 1)).toBe(false);
    expect(events()).toHaveLength(3);

    page.pathname = "/commande/confirmation";
    page.search = "?commande=A&cle=SECRET";
    syncShopAnalytics();
    expect(browser["ga-disable-G-B5DVF5T085"]).toBe(true);
    expect(events()).toHaveLength(3);
    expect(trackPublicItem("add_to_cart", "product_123", 2)).toBe(false);
    expect(JSON.stringify(browser.dataLayer)).not.toContain("SECRET");

    cookies = choice(false) + "; _ga=old; _ga_B5DVF5T085=old";
    page.pathname = "/";
    syncShopAnalytics();
    expect(browser["ga-disable-G-B5DVF5T085"]).toBe(true);
    expect(removed.some((value) => value.startsWith("_ga_B5DVF5T085=;"))).toBe(true);
  });
});