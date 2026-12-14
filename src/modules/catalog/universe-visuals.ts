/**
 * Habillage des cartes « Catégories » de l'accueil : une icône et une couleur propres à chaque univers,
 * et une photo produit choisie à la main (produit réel du catalogue, photo fournisseur CJ).
 * Si le produit choisi n'est plus publié, la carte reprend l'image automatique de la catégorie
 * (voir category-images.ts), puis une simple teinte de couleur. Aucune donnée catalogue n'est modifiée.
 */
export type UniverseIcon =
  | "paw"
  | "tent"
  | "lamp"
  | "laptop"
  | "sparkles"
  | "shirt"
  | "briefcase"
  | "hammer"
  | "baby";

export type UniverseVisual = {
  icon: UniverseIcon;
  /** Classes Tailwind du badge d'icône (fond + couleur) et du dégradé de secours sans photo. */
  badge: string;
  fallback: string;
  /** Slug du produit publié dont la photo illustre la carte. */
  productSlug?: string;
};

const DEFAULT_VISUAL: UniverseVisual = {
  icon: "sparkles",
  badge: "bg-electric-500 text-white",
  fallback: "from-electric-100 to-electric-50",
};

export const UNIVERSE_VISUALS: Record<string, UniverseVisual> = {
  "accessoires-pour-animaux": {
    icon: "paw",
    badge: "bg-amber-500 text-white",
    fallback: "from-amber-100 to-amber-50",
    productSlug: "panier-grotte-pour-chat-pot-de-miel",
  },
  "activites-sport-et-plein-air": {
    icon: "tent",
    badge: "bg-emerald-600 text-white",
    fallback: "from-emerald-100 to-emerald-50",
    productSlug: "hamac-imprime-en-toile-parachute",
  },
  "maison-decoration-et-rangement": {
    icon: "lamp",
    badge: "bg-orange-500 text-white",
    fallback: "from-orange-100 to-orange-50",
    productSlug: "veilleuse-led-oiseaux-sur-buche-a-detecteur-de-mouvement",
  },
  "jouets-bebe-et-enfants": {
    icon: "baby",
    badge: "bg-sky-500 text-white",
    fallback: "from-sky-100 to-sky-50",
  },
  "high-tech-et-accessoires": {
    icon: "laptop",
    badge: "bg-electric-500 text-white",
    fallback: "from-electric-100 to-electric-50",
    productSlug: "support-d-ordinateur-portable-ergonomique-a-6-hauteurs",
  },
  "beaute-et-bien-etre": {
    icon: "sparkles",
    badge: "bg-rose-500 text-white",
    fallback: "from-rose-100 to-rose-50",
    productSlug: "set-de-pinceaux-de-maquillage-elan-de-noel",
  },
  "mode-et-accessoires": {
    icon: "shirt",
    badge: "bg-violet-500 text-white",
    fallback: "from-violet-100 to-violet-50",
    productSlug: "sac-selle-bandouliere-en-cuir-de-vache",
  },
  "accessoires-du-quotidien": {
    icon: "briefcase",
    badge: "bg-teal-600 text-white",
    fallback: "from-teal-100 to-teal-50",
    productSlug: "porte-documents-de-voyage-multifonction",
  },
  "bricolage-et-outillage": {
    icon: "hammer",
    badge: "bg-night-800 text-white",
    fallback: "from-slate-200 to-slate-50",
    productSlug: "tournevis-electrique-rechargeable",
  },
};

export function universeVisual(slug: string): UniverseVisual {
  return UNIVERSE_VISUALS[slug] ?? DEFAULT_VISUAL;
}
