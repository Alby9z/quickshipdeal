import type { CjText } from "./index";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

/** Lot 21 : jardin et plantes (données CJ relues le 01/12/2026). */
export const B021: Record<string, CjText> = {
  "1861321197368528896": t("Vaporisateur d'huile en verre borosilicaté", "Spray à huile pour la cuisson, les salades et le barbecue.", "Ce vaporisateur dose finement l'huile d'olive ou le vinaigre sur vos plats, salades et grillades, pour cuisiner avec moins de matière grasse.", ["Matière : verre borosilicaté", "Usage : cuisine, barbecue, pique-nique", "Nettoyage facile"], "maison-cuisine-et-accessoires"),
  "1358324740082765824": t("Système de brumisation programmable pour terrarium", "Brumisateur 5 V à 2 buses pour humidifier plantes et terrariums.", "Ce système de brumisation programmable maintient l'humidité de vos plantes tropicales ou de votre terrarium à intervalles réguliers.", ["Alimentation : 5 V, 5 W maximum", "Nombre de buses : 2", "Dimensions : 80 × 100 × 35 mm", "Programmation des cycles de brumisation"]),
  "1357271603666358272": t("Vaporisateur électrique pour plantes", "Brumisateur rechargeable à commande d'un bouton, en 5 coloris.", "Ce vaporisateur électrique brumise vos plantes sans fatiguer vos doigts : deux pressions pour démarrer, une pour arrêter.", ["Fonctionnement électrique, un seul bouton", "Usage : plantes d'intérieur, semis, jardin", "Coloris : blanc, rose, orange, bleu ou vert"]),
  "2503280145111621200": { reject: "informations CJ insuffisantes pour rédiger une fiche fiable" },
  "1703655021935603712": t("Genouillère chauffante à vibrations", "Masseur de genou 5 V : 3 niveaux de chaleur et 3 modes de vibration.", "Cette genouillère chauffante enveloppe le genou d'une chaleur douce et de vibrations pour un moment de détente après l'effort ou une longue journée.", ["Alimentation : 5 V, 7 W", "Chaleur : 3 niveaux", "Vibrations : 3 modes", "Taille unique", "Coloris : gris"], "beaute-bien-etre-et-relaxation"),
  "C33BB7B0-47DF-424A-A8D6-A47BDDE210E7": t("Programmateur d'arrosage pour goutte-à-goutte", "Minuterie d'arrosage automatique pour le jardin et les jardinières.", "Ce programmateur déclenche l'arrosage à heures fixes pour garder vos plantes hydratées, même pendant vos absences.", ["Matière : plastique", "Type : arrosage goutte-à-goutte", "Programmation horaire"]),
  "1514429748578103296": t("Pot en céramique pour plantes grasses, motif mignon", "Petit pot blanc en céramique au style cartoon, 2 modèles.", "Ce petit pot en céramique accueille succulentes et cactus avec une touche de fantaisie sur un bureau ou un rebord de fenêtre.", ["Matière : céramique", "Modèle TIMO : 150 × 85 × 75 mm", "Modèle YIMO : 115 × 120 × 80 mm", "Coloris : blanc"]),
  "1371368299513909248": t("Suspension pour plante en corde de jute", "Porte-pot à suspendre au style rétro, pour l'intérieur ou l'extérieur.", "Cette suspension en corde de jute met vos plantes en valeur en hauteur, au salon, sur un balcon ou dans une véranda.", ["Matière : corde de jute", "Style : rétro", "Usage : intérieur ou extérieur"]),
};
