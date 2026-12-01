/**
 * Sélection de produits CJ à importer, choisie à la main à partir du catalogue réel CJ
 * (recherches du 01/12/2026). Chaque ligne : identifiant CJ (pid), sous-catégorie boutique (slug)
 * et nom français. Les photos, descriptions, variantes, prix et stocks viennent de l'API CJ.
 */
export type CjSelectionEntry = { pid: string; category: string; name: string };

export const CJ_SELECTION: CjSelectionEntry[] = [];
