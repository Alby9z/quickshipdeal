/** Titres et descriptions calibrés pour l'affichage dans Google (titre ≈ 60 caractères, description 110 à 160). */

export const BRAND_SUFFIX = " | QuickShipDeals";
export const TITLE_MAX = 60;
export const DESC_MIN = 110;
export const DESC_MAX = 160;

/** Titre de page : le suffixe de marque n'est ajouté que s'il tient dans la limite ; sinon le titre seul est utilisé. */
export function fitTitle(name: string): string | { absolute: string } {
  const t = name.replace(/\s+/g, " ").trim();
  return t.length + BRAND_SUFFIX.length <= TITLE_MAX ? t : { absolute: t };
}

/** Coupe proprement un texte à `max` caractères, sur une fin de mot, avec des points de suspension. */
export function clip(text: string, max = DESC_MAX): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.–-]+$/, "") + "…";
}

/** Meta description : complétée par une phrase de réassurance si elle est trop courte, puis limitée à 160 caractères. */
export function fitDescription(text: string | null | undefined, complement: string): string | undefined {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return complement ? clip(complement) : undefined;
  if (t.length >= DESC_MIN) return clip(t);
  const sep = /[.!?…]$/.test(t) ? " " : ". ";
  return clip(t + sep + complement);
}

/** Texte brut d'un contenu Markdown (titres, liens, emphases retirés), pour en tirer une description. */
export function markdownToText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#{1,6}\s+.*$/gm, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/\[[^\]]*]?/g, " ") // texte provisoire entre crochets (« [À COMPLÉTER…] ») : jamais dans une description
    .replace(/[*_`>|]/g, " ")
    .replace(/^\s*[-+]\s+/gm, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const PRODUCT_COMPLEMENT = "Paiement sécurisé, prix TTC et suivi de livraison sur QuickShipDeals.";
export const BLOG_COMPLEMENT = "Guides d'achat et conseils pratiques par l'équipe QuickShipDeals.";
export const CATEGORY_COMPLEMENT = "Sélection QuickShipDeals : paiement sécurisé, prix TTC et suivi de livraison.";

/**
 * Titre d'une catégorie : un nom très court (« Bijoux ») donne un titre trop pauvre dans Google.
 * On complète avec une formule d'achat, en gardant le plus long titre qui tient en 60 caractères.
 */
export function categoryTitle(name: string): string | { absolute: string } {
  const n = name.replace(/\s+/g, " ").trim();
  if (n.length + BRAND_SUFFIX.length >= 40) return fitTitle(n);
  const candidates = [
    `${n} : achat en ligne et livraison suivie`,
    `${n} : achat en ligne et livraison`,
    `${n} : sélection et achat en ligne`,
    `${n} en ligne`,
  ].filter((c): c is string => !!c && c.length + BRAND_SUFFIX.length <= TITLE_MAX);
  return candidates[0] ?? fitTitle(n);
}
