export const GA_MEASUREMENT_ID = "G-B5DVF5T085";
export const CONSENT_COOKIE = "qsd_consent";
export const CONSENT_VERSION = 2;
export const CONSENT_TTL = 180 * 24 * 60 * 60;

export type Consent = { necessary: true; analytics: boolean; marketing: boolean; at: string; version: number };

/** Les anciens consentements, accordés avant l'intégration GA4, ne sont pas valides. */
export function parseConsent(cookie: string, now = Date.now()): Consent | null {
  const match = cookie.match(/(?:^|;\s*)qsd_consent=([^;]+)/);
  if (!match?.[1]) return null;
  try {
    const value = JSON.parse(decodeURIComponent(match[1])) as Partial<Consent>;
    const time = typeof value.at === "string" ? Date.parse(value.at) : NaN;
    if (value.version !== CONSENT_VERSION || value.necessary !== true ||
        typeof value.analytics !== "boolean" || typeof value.marketing !== "boolean" ||
        !Number.isFinite(time) || time > now || now - time >= CONSENT_TTL * 1000) return null;
    return value as Consent;
  } catch {
    return null;
  }
}

/** N'autorise que des pages de découverte : aucune URL de compte, commande, facture,
 * suivi, newsletter, formulaire, recherche libre ou administration. */
export function analyticsPath(path: string): string | null {
  if (["/", "/boutique", "/catalogue", "/categories", "/nouveautes", "/meilleures-ventes",
    "/promotions", "/selection", "/noel", "/panier", "/blog", "/a-propos",
    "/faq", "/livraison", "/politique-de-livraison", "/politique-de-retour",
    "/cgv", "/cookies", "/confidentialite", "/mentions-legales"].includes(path)) return path;
  return /^\/(?:produit|categorie|blog(?:\/categorie)?)\/[a-z0-9][a-z0-9-]*\/?$/i.test(path) ? path : null;
}

export function analyticsLocation(hostname: string, path: string): string | null {
  const safePath = analyticsPath(path);
  return hostname === "www.quickshipdeals.com" && safePath ? "https://www.quickshipdeals.com" + safePath : null;
}