"use client";

import { CONSENT_TTL, GA_MEASUREMENT_ID, analyticsLocation, parseConsent } from "./shop-analytics-consent";

type GAWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  "ga-disable-G-B5DVF5T085"?: boolean;
};

const DISABLE_KEY = `ga-disable-${GA_MEASUREMENT_ID}` as const;
let initialized = false;
let lastLocation = "";

function context() {
  if (typeof window === "undefined" || location.protocol !== "https:" || !parseConsent(document.cookie)?.analytics) return null;
  const page_location = analyticsLocation(location.hostname, location.pathname);
  return page_location ? { page_location, page_referrer: "", page_title: "QuickShipDeals — " + location.pathname } : null;
}

function removeCookies() {
  const names = document.cookie.split(";").map((part) => part.trim().split("=")[0]).filter((name): name is string => Boolean(name && (name === "_ga" || name.startsWith("_ga_"))));
  for (const name of names) {
    for (const domain of ["", "; Domain=www.quickshipdeals.com", "; Domain=.quickshipdeals.com"]) {
      document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${domain}`;
    }
  }
}

export function deactivateShopAnalytics(clearCookies = false) {
  if (typeof window === "undefined") return;
  const w = window as GAWindow;
  w[DISABLE_KEY] = true;
  lastLocation = "";
  if (clearCookies && location.hostname === "www.quickshipdeals.com") removeCookies();
}

export function syncShopAnalytics() {
  if (typeof window === "undefined") return;
  const ctx = context();
  if (!ctx) {
    deactivateShopAnalytics(!parseConsent(document.cookie)?.analytics);
    return;
  }
  const w = window as GAWindow;
  w[DISABLE_KEY] = false;
  if (!initialized) {
    initialized = true;
    w.dataLayer = w.dataLayer || [];
    // gtag.js attend un objet Arguments dans la file dataLayer (extrait officiel Google).
    // eslint-disable-next-line prefer-rest-params
    w.gtag = function () { w.dataLayer?.push(arguments); };
    w.gtag("js", new Date());
    w.gtag("config", GA_MEASUREMENT_ID, {
      ...ctx, send_page_view: false, allow_google_signals: false,
      allow_ad_personalization_signals: false, cookie_expires: CONSENT_TTL, cookie_update: false,
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_MEASUREMENT_ID;
    script.referrerPolicy = "no-referrer";
    script.onerror = () => { script.remove(); initialized = false; lastLocation = ""; };
    document.head.appendChild(script);
  }
  if (lastLocation !== ctx.page_location) {
    lastLocation = ctx.page_location;
    w.gtag?.("event", "page_view", { ...ctx, send_to: GA_MEASUREMENT_ID });
  }
}

/** Les seuls événements commerciaux permis ne contiennent ni données client ni identifiant de commande. */
export function trackPublicItem(event: "view_item" | "add_to_cart", productId: string, quantity = 1): boolean {
  try {
    const ctx = context();
    if (!ctx || !/^[a-z0-9_-]{1,128}$/i.test(productId) || !Number.isInteger(quantity) || quantity <= 0) return false;
    syncShopAnalytics();
    const w = window as GAWindow;
    if (w[DISABLE_KEY] || !w.gtag) return false;
    w.gtag("event", event, { ...ctx, send_to: GA_MEASUREMENT_ID, items: [{ item_id: productId, quantity }] });
    return true;
  } catch {
    // Une mesure d'audience ne doit jamais bloquer le panier ou l'affichage.
    return false;
  }
}