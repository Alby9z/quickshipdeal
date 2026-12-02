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

/** Lot 28 : brosse chat, supports, bien-être, voyage (données CJ relues le 02/12/2026). */
export const B028: Record<string, CjText> = {
  "1644208307106107392": t("Brosse autonettoyante pour chat et chien", "Brosse à picots rétractables : un bouton libère les poils récoltés.", "Cette brosse retire le sous-poil, les nœuds et les poils morts. Une simple pression sur le bouton rétracte les picots pour retirer les poils d'un geste.", ["Convient aux poils courts et longs", "Picots rétractables, nettoyage en un geste", "Poids : environ 70 g", "Coloris : bleu, gris ou rose"]),
  "1747832019599499264": { reject: INSUFFISANT },
  "6445055A-5944-431B-9CF2-BD6BCA0945E3": { reject: DOUBLON },
  "F8DB1006-6B6A-42ED-BCC8-9EF9A6EFA595": { reject: INSUFFISANT },
  "1484218801988964352": { reject: INSUFFISANT },
  "1658288600263438336": { reject: MARQUE },
  "2503050821591620300": { reject: MARQUE },
  "2603040637031622300": { reject: MARQUE },
  "1784816998669619200": { reject: MARQUE },
  "1775462522007588864": { reject: HORS },
  "2604170207271622900": { reject: HORS },
  "A037979F-79AE-4D1F-8603-5A3364FB862C": { reject: VETEMENT },
  "2505150522401627000": { reject: VETEMENT },
  "A1F6DF4D-C04D-4B54-BC28-B3341C8E7845": { reject: VETEMENT },
  "1490201704463994880": { reject: VETEMENT },
  "2503140939131605200": { reject: PRIX },
  "2606020200181622900": { reject: "appareil de massage à allégations de soin (fatigue oculaire) et prix élevé" },
  "2603040404401636600": t("Housse de coussin pour les yeux en lin", "Housse en lin de 21 × 10 cm pour coussin de relaxation des yeux.", "Cette housse en lin habille un coussin pour les yeux, utilisé pendant le yoga, la méditation ou un moment de repos.", ["Matière : lin", "Dimensions : 21 × 10 cm", "Coloris : bleu foncé, gris clair ou rose lotus", "Housse seule, coussin non inclus"]),
  "2609171234201614700": t("Kit de voyage : coussin de cou, masque et bouchons d'oreilles", "Coussin en U à mémoire de forme, masque de nuit et bouchons d'oreilles.", "Ce kit réunit l'essentiel pour dormir en avion, en train ou en voiture : un coussin de cou en mousse à mémoire de forme, un masque de nuit et des bouchons d'oreilles.", ["Coussin en U en mousse à mémoire de forme", "Masque de nuit et bouchons d'oreilles inclus", "Dimensions : 27 × 25 × 12 cm", "Poids : environ 410 g"], "quotidien-voyage"),
  "8418CB49-00CF-4FDF-B1C2-B624F6823C28": { reject: HORS },
  "2504300913301604800": { reject: HORS },
  "D6C572CC-1B45-413B-BFDA-034991C53CC0": { reject: HORS },
  "1530399363414110208": { reject: DOUBLON },
};
