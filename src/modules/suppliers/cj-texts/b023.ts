import type { CjText } from "./index";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

const INCOHERENT = "informations CJ incohérentes (matière ou dimensions contradictoires)";

/** Lot 23 : plateaux décoratifs remontés par la recherche « atelier », reclassés (données CJ relues le 02/12/2026). */
export const B023: Record<string, CjText> = {
  "2512121519201603000": t("Plateau à bagues en velours ou lin", "Présentoir à bijoux à rainures pour ranger bagues et boucles d'oreilles.", "Ce plateau garde vos bagues alignées et visibles dans leurs rainures : pratique sur une coiffeuse ou dans un tiroir. Il se pose à plat (il ne tient pas debout).", ["Revêtement : velours (noir, beige, marron) ou coton-lin (vert, blanc cassé)", "Usage : bagues, boucles d'oreilles", "À poser à plat", "Poids : environ 460 g"], "mode-bijoux"),
  "1792799536654594048": { reject: INCOHERENT },
  "1491308356302934016": t("Plateau rétro en céramique à damier", "Vide-poche décoratif à motif damier, de forme originale.", "Ce plateau en céramique au motif damier rétro sert de vide-poche, de plateau à bijoux ou de petite assiette de présentation.", ["Matière : céramique", "Motif : damier, style rétro", "Usage : vide-poche, présentation", "Poids : environ 540 g"], "maison-decoration-interieure"),
  "1403167178081046528": t("Plateau ovale en merisier sculpté à la main", "Plateau à thé ou à café de style japonais, en bois massif.", "Ce plateau ovale sculpté à la main dans du merisier accompagne le thé, le café ou une collation, et décore une table basse avec simplicité.", ["Matière : merisier", "Fabrication : sculpté à la main", "Style : japonais", "Poids : environ 300 g"], "maison-decoration-interieure"),
  "2510130531101613600": { reject: INCOHERENT },
  "1358696284118192128": t("Plateau rond miroir en verre et métal", "Plateau décoratif pour parfums, bijoux ou produits de beauté.", "Ce plateau rond à fond miroir met en valeur flacons de parfum, bijoux et produits de beauté sur une coiffeuse ou dans la salle de bain.", ["Matière : verre et métal", "Fond : miroir", "Forme : ronde", "Poids : environ 1 kg"], "maison-decoration-interieure"),
};
