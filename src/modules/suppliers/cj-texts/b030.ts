import type { CjText } from "./index";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

const DOUBLON = "doublon fonctionnel d'un produit déjà retenu";
const MARQUE = "accessoire dédié à une marque tierce ou marque citée dans le titre ou la fiche";
const INSUFFISANT = "informations CJ insuffisantes ou incohérentes pour rédiger une fiche fiable";
const PRIX = "prix très au-dessus du marché pour ce type de produit";
const HORS = "hors sujet pour la boutique ou la sous-catégorie";
const VETEMENT = "vêtement : hors de l'offre de la boutique";
const EPI = "lunettes de soleil (EPI) : marquage CE et catégorie de filtre non attestés par CJ";
const SECTEUR = "appareil chauffant livré avec alimentation secteur : conformité CE non attestée par CJ";

/** Lot 30 : macramé, déco, montre (données CJ relues le 02/12/2026). */
export const B030: Record<string, CjText> = {
  "1549277345528426496": { reject: PRIX },
  "1590955645040340992": { reject: DOUBLON },
  "1546317788699176960": t("Étagère murale suspendue en macramé", "Étagère en bois suspendue par des cordes tressées, style bohème.", "Cette étagère murale en bois est suspendue par des cordes en macramé tressées à la main. Elle accueille une plante, des bougies ou de petits objets dans une chambre ou un salon.", ["Tablette en bois", "Suspension en cordes de macramé tressées", "Style bohème", "Deux modèles au choix"], "maison-decoration-interieure"),
  "1369222391481372672": t("Rideau mural en macramé tissé main", "Grande tenture bohème en coton, pour mur ou encadrement de porte.", "Ce rideau en macramé tissé à la main habille un mur, une porte ou une tête de lit dans un style bohème.", ["Tissé à la main", "Usage : tenture murale ou rideau de porte", "Entretien : lavage à la main, séchage à plat", "Poids : environ 1,5 kg"], "maison-decoration-interieure"),
  "5226DE00-B677-48A5-AF00-E7208588FC2D": t("Abat-jour en macramé de coton", "Abat-jour suspendu tissé main, 30 cm de diamètre.", "Cet abat-jour en cordelette de coton tissée à la main apporte une lumière douce et une touche bohème. Il se fixe sur une suspension existante (douille et ampoule non fournies).", ["Matière : cordelette de coton", "Diamètre : 30 cm, longueur : environ 60 cm", "Poids : environ 508 g", "Douille et ampoule non fournies"], "maison-eclairage"),
  "1570706176592064512": { reject: PRIX },
  "2603040640271616000": { reject: MARQUE },
  "1386936107438051328": { reject: PRIX },
  "1774003063221653504": { reject: HORS },
  "1766708526942007296": { reject: HORS },
  "1E16FE0C-76E8-4803-BB87-9ED453BD4242": { reject: HORS },
  "EC947F9E-832B-4D0A-9642-354D2CC8D158": { reject: HORS },
  "CF618576-E78F-47E7-B606-AB25487AE0EA": { reject: INSUFFISANT },
  "E8A8C316-3F8B-4691-8F59-2FAC29EAF57E": { reject: VETEMENT },
  "907D84A3-F9B2-417D-8C58-B74489AA1E17": { reject: VETEMENT },
  "1545119463153086464": { reject: VETEMENT },
  "1516017461026631680": { reject: VETEMENT },
  "2606120903211600900": { reject: VETEMENT },
  "1447488070579523584": { reject: DOUBLON },
  "2610231219141621000": { reject: DOUBLON },
  "2512180215541638600": { reject: "produit présenté pour la moxibustion et la convalescence post-opératoire : allégations de soin non justifiées" },
  "1631939944438575104": { reject: EPI },
  "1540542032987566080": { reject: EPI },
  "E73DE1F7-CAF8-4DB6-8F77-3F5362FBE9AB": { reject: SECTEUR },
  "D689FEFD-0C2A-45E4-8DDF-963FD6CA59C0": { reject: SECTEUR },
  "D613FD8C-FBFE-4423-8419-F6759782BB1D": { reject: MARQUE },
  "7682DFC5-4CF0-4481-9671-2ED6393E7042": t("Montre à affichage analogique et numérique", "Montre étanche 30 m, cadran de 53 mm, aiguilles et écran digital.", "Cette montre combine aiguilles et affichage numérique sur un grand cadran de 53 mm. Étanche jusqu'à 30 m, elle convient au quotidien comme au sport.", ["Affichage : aiguilles et numérique", "Étanchéité : 30 m", "Diamètre du cadran : 53 mm, épaisseur : 16 mm", "Verre minéral renforcé", "Coloris : argent, vert, or, bleu ou noir"], "mode-montres"),
  "083803DA-57AA-48C0-A521-98A1EA32EFD4": { reject: HORS },
  "E0BB39F3-5C9C-4FE4-A7F9-5B1F74FA0CDB": { reject: INSUFFISANT },
};
