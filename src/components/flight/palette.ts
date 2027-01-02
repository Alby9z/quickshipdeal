import { universeVisual, type UniverseIcon } from "@/modules/catalog/universe-visuals";

/** Teinte de chaque rayon : fond de carte et halos. */
const TINTS: Record<UniverseIcon, string> = {
  paw: "#ffb765",
  tent: "#6fe0b0",
  lamp: "#ffd968",
  baby: "#9fd8ff",
  laptop: "#86b4ff",
  sparkles: "#d3b5ff",
  shirt: "#ff9f73",
  briefcase: "#67d9d2",
  hammer: "#ffe474",
};

/** Couleur du plateau 3D : choisie pour que l'objet et le carton orange ressortent. */
const TONES: Record<UniverseIcon, string> = {
  paw: "#7fd6cb",
  tent: "#b9e58c",
  lamp: "#bcaeff",
  baby: "#9fd8ff",
  laptop: "#ffc4ae",
  sparkles: "#ffe08a",
  shirt: "#9cc4ff",
  briefcase: "#ffb39c",
  hammer: "#c3cdf9",
};

export const SKY = "#cfeaff";

export const universeTint = (slug: string) => TINTS[universeVisual(slug).icon];
export const universeTone = (slug: string) => TONES[universeVisual(slug).icon];
export const universeIcon = (slug: string) => universeVisual(slug).icon;
export const objectImage = (icon: string) => `/images/rayons/${icon}.webp`;
