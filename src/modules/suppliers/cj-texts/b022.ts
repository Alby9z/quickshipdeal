import type { CjText } from "./index";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

/** Lot 22 : mobilier et accessoires (données CJ relues le 01/12/2026). */
export const B022: Record<string, CjText> = {
  "2411080937301622600": { reject: "barrière de lit pour enfant : sécurité enfant (norme EN 12952) non attestée par CJ" },
  "1382966291006099456": t("Plateau d'accoudoir figurine animale en résine", "Statuette chien, chat ou licorne portant un plateau, à poser sur le bras du canapé.", "Cette figurine en résine se pose à cheval sur l'accoudoir du canapé et porte un petit plateau rond pour une tasse, une télécommande ou un bol de friandises.", ["Matière : résine", "Figurine : 22 × 10 × 21,5 cm", "Plateau : 23 cm de diamètre", "Coloris : rouge, gris ou vert", "Poids : environ 1,2 kg"]),
  "6AD497EE-8767-4524-8494-56AADBFFA1FB": { reject: "vêtement hors sujet pour la sous-catégorie" },
  "1391678557427732480": { reject: "marque tierce dans le titre (Umbra)" },
  "620A4273-4D91-415F-A672-1BB9DFF15FB0": t("Bloque-porte de sécurité portable", "Cale anti-intrusion en alliage à glisser sous une porte, pour la maison ou le voyage.", "Ce bloque-porte se glisse au bas d'une porte et empêche son ouverture depuis l'extérieur : un complément de sécurité simple pour une chambre d'hôtel, une location ou la maison.", ["Matière : alliage métallique", "Épaisseur de porte compatible : 30 à 50 mm", "Portable, sans installation", "Poids : environ 290 g"]),
  "1439860891398049792": t("Butée de porte anti-intrusion en alliage de zinc", "Bloque-porte au sol robuste, noir ou rouge.", "Cette butée en alliage de zinc se fixe au sol derrière la porte pour limiter son ouverture et renforcer la sécurité de l'entrée.", ["Matière : alliage de zinc", "Installation : fixation au sol", "Coloris : noir ou rouge", "Poids : environ 440 g"]),
  "1587417314608295936": { reject: "prix très au-dessus du marché pour une petite cale magnétique" },
  "1569249694818250752": { reject: "doublon fonctionnel du bloque-porte portable déjà retenu" },
};
