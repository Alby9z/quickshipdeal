/**
 * Libellés de variantes en français à partir des options CJ (ex. { Color: "Light blue", Size: "S" } → « Bleu clair / S »).
 * Traduction mot à mot des couleurs et termes courants ; un terme inconnu est gardé tel quel (aucune invention).
 */
const PHRASES: Record<string, string> = {
  "light blue": "Bleu clair", "dark blue": "Bleu foncé", "navy blue": "Bleu marine", "sky blue": "Bleu ciel", "royal blue": "Bleu roi",
  "lake blue": "Bleu lac", "retro blue": "Bleu rétro", "denim blue": "Bleu denim", "light grey": "Gris clair", "light gray": "Gris clair",
  "dark grey": "Gris foncé", "dark gray": "Gris foncé", "light green": "Vert clair", "dark green": "Vert foncé", "army green": "Vert armée",
  "mint green": "Vert menthe", "light pink": "Rose clair", "rose gold": "Or rose", "rose red": "Rouge rosé", "wine red": "Bordeaux",
  "camouflage black": "Camouflage noir", "coffee color": "Café", "transparent color": "Transparent", "white light": "Lumière blanche",
  "warm light": "Lumière chaude", "little cow": "Petite vache", "porcelain white": "Blanc porcelaine", "warm white": "Blanc chaud", "one size": "Taille unique", "free size": "Taille unique",
};
const WORDS: Record<string, string> = {
  black: "Noir", white: "Blanc", red: "Rouge", blue: "Bleu", green: "Vert", yellow: "Jaune", pink: "Rose", purple: "Violet",
  orange: "Orange", grey: "Gris", gray: "Gris", brown: "Marron", beige: "Beige", khaki: "Kaki", navy: "Marine", silver: "Argent",
  gold: "Or", golden: "Doré", transparent: "Transparent", clear: "Transparent", coffee: "Café", camel: "Camel", apricot: "Abricot",
  wine: "Bordeaux", ivory: "Ivoire", champagne: "Champagne", camouflage: "Camouflage", multicolor: "Multicolore", colorful: "Multicolore",
  wood: "Bois", natural: "Naturel", light: "clair", dark: "foncé", style: "Modèle", set: "Lot", pcs: "pièces", pieces: "pièces",
  pounds: "livres", with: "et", and: "et", butterfly: "papillon", heart: "cœur", peach: "pêcher", dream: "rêve", ribbon: "ruban",
  gery: "Gris", male: "Homme", female: "Femme", velvet: "velours", purplish: "Violacé",
  steel: "acier", strip: "bracelet", deer: "Cerf", owl: "Hibou", cow: "Vache", elephant: "Éléphant", combo: "", large: "Grand", small: "Petit", medium: "Moyen",
};

function translate(value: string): string {
  const v = value.trim();
  if (!v) return v;
  const phrase = PHRASES[v.toLowerCase()];
  if (phrase) return phrase;
  const out = v.split(/\s+/).map((w) => WORDS[w.toLowerCase()] ?? w).filter(Boolean).join(" ");
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export function frenchVariantLabel(options: unknown, fallback: string): string {
  if (!options || typeof options !== "object") return fallback;
  const values = Object.values(options as Record<string, unknown>).filter((x): x is string => typeof x === "string" && x.trim() !== "");
  if (!values.length) return fallback;
  return values.map(translate).join(" / ").slice(0, 120);
}

/** Variante à prise électrique hors Europe (la boutique livre en France). */
export function hasForeignPlug(options: unknown): boolean {
  if (!options || typeof options !== "object") return false;
  return Object.values(options as Record<string, unknown>).some((x) => typeof x === "string" && ["US", "UK", "AU", "JP", "CH"].includes(x.trim().toUpperCase()));
}

const KEYS: Record<string, string> = {
  color: "Couleur", colour: "Couleur", size: "Taille", style: "Modèle", specification: "Modèle", specifications: "Modèle", model: "Modèle",
  material: "Matière", type: "Type", capacity: "Capacité", length: "Longueur", quantity: "Quantité", plug: "Prise", variante: "Variante",
  pattern: "Motif", shape: "Forme", number: "Nombre", weight: "Poids", power: "Puissance", version: "Version",
};

/** Nom d'option CJ en français (« Color » → « Couleur ») ; inconnu : gardé tel quel. */
export function frenchOptionName(key: string): string {
  const k = key.trim();
  return KEYS[k.toLowerCase()] ?? k;
}

/** Valeur d'option CJ en français (« Light blue » → « Bleu clair »). */
export function frenchOptionValue(value: string): string {
  return translate(value);
}
