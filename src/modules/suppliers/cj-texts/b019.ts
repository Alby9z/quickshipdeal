import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes pour rédiger une fiche fiable";
const SECTEUR = "appareil sur secteur : conformité CE (basse tension) non attestée";
const HORS_SUJET = "article hors sujet pour cette sous-catégorie";
const MARQUE = "produit ou accessoire d'une marque tierce";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

/** Lot 19 : coiffure, bien-être, mesure, lampes, atelier (données CJ relues le 01/12/2026). */
export const B019: Record<string, CjText> = {
  "A23F3452-CDC6-4C23-A002-3D18E1DF496C": { reject: DOUBLON },
  "39F1A61B-A4B5-4298-83F4-EA3ECC468BD2": { reject: SECTEUR },
  "4FF7314C-FF97-45E6-92D1-E63280DB0500": { reject: SECTEUR },
  "B2A795B8-C33C-4033-BC92-1EA7E3A3BAB1": { reject: DOUBLON },
  "1643092167352651776": { reject: DOUBLON },
  "1784463093809025024": { reject: "matière non précisée (risque de fourrure animale)" },

  "1385584148260982784": { reject: DOUBLON },
  "47ED5FDB-F535-4EE2-B586-82D00E478570": { reject: "tapis de jeu pour enfants : univers enfants non ouvert" },
  "1721805942188154880": t("Masque de nuit chaud ou froid à la lavande", "Masque occultant en coton pour compresse chaude ou froide, en violet ou gris.", "Ce masque en coton occulte la lumière pour mieux dormir. Réchauffé ou rafraîchi, il apporte aussi un moment de détente aux yeux fatigués par les écrans.", ["Matière : coton", "Usage : compresse chaude ou froide, sommeil", "Coloris : violet foncé ou gris"]),
  "1685939314720514048": { reject: "masseur à microcourant (électrostimulation) : hors catalogue" },
  "1643187244762664960": { reject: INFO },
  "47BDDAA8-569B-489D-A588-72BE84FDFE32": { reject: INFO },
  "1590590902484086784": { reject: PRIX },

  "1366639765537034240": { reject: MARQUE },
  "1386256351948312576": t("Niveau à bulle de précision en barre", "Niveau d'atelier haute précision, longueurs de 100 à 300 mm.", "Ce niveau à bulle de précision contrôle la planéité et l'horizontalité des machines, établis et pièces d'ouvrage.", ["Type : niveau en barre", "Longueurs : 100, 150, 200, 250 ou 300 mm", "Usage : contrôle de précision en atelier"]),
  "95A4992B-A6A6-4A9B-AD9F-7AFD210E633C": { reject: "équipement tactique : hors charte" },
  "1575813282697588736": { reject: HORS_SUJET },
  "BD89112C-1A92-4D12-A547-5D8DABE4343E": t("Jauge magnétique de carrossage et chasse", "Niveau magnétique pour contrôler la géométrie des roues de voiture.", "Cette jauge magnétique se pose sur le moyeu pour mesurer le carrossage et la chasse des roues lors de vos réglages de géométrie.", ["Fixation magnétique universelle", "Mesures : carrossage, chasse", "Pour voitures et utilitaires"], "quotidien-accessoires-auto"),
  "2503290158521612600": { reject: DOUBLON },
  "1416309106968498176": { reject: "appareil radio 433 MHz : conformité CE (directive RED) non attestée" },

  "2605260654581600300": { reject: PRIX },
  "CB068B99-4A7F-441A-B3F2-43E3E9B83D1A": { reject: HORS_SUJET },
  "1606510679660441600": { reject: "puissance lumineuse annoncée irréaliste" },
  "5F49F2E5-F7A2-469D-9D7C-3D4261BE5F22": { reject: MARQUE },
  "1358252888480157696": { reject: MARQUE },

  "1663729841801269248": { reject: HORS_SUJET },
  "2408210617331626500": { reject: HORS_SUJET },
  "B3888B78-388D-4653-8D32-4585B64B4FC2": { reject: PRIX },
  "1378953162240692224": { reject: SECTEUR },
  "2108089286820573185": { reject: SECTEUR },
  "EAC9D359-36BE-4DBD-8441-10175F9265C1": { reject: HORS_SUJET },
  "1639830450426359808": { reject: "accessoire pour le tabac : hors charte" },
  "31023593-3F23-408B-8549-35B12B009A2E": { reject: HORS_SUJET },
};
