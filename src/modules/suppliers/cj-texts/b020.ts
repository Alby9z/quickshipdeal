import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes pour rédiger une fiche fiable";
const HORS_SUJET = "article hors sujet pour cette sous-catégorie";
const RADIO = "appareil radio : conformité CE (directive RED) non attestée";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});
const VASE = "Ce vase apporte une touche décorative à une table, une étagère ou une console, avec ou sans fleurs.";
const PINCEAUX = "Ce set de pinceaux couvre toutes les étapes du maquillage : teint, poudre, blush et yeux. Lavez les pinceaux régulièrement à l'eau tiède savonneuse et laissez-les sécher à plat.";

/** Lot 20 : toilettage, sport, camping, vélo, loisirs, décoration, bracelets, pinceaux, auto, lampes (données CJ relues le 01/12/2026). */
export const B020: Record<string, CjText> = {
  "2095793584358912001": { reject: INFO },
  "2118984724047302658": { reject: PRIX },
  "2118967282743316482": { reject: PRIX },
  "2118971771579371522": { reject: PRIX },

  "799179F7-39BB-4159-A3E7-A563062B128A": t("Brassard de course pour téléphone, rotatif", "Support de bras léger à scratch, orientable, pour courir les mains libres.", "Ce brassard maintient votre téléphone sur le bras pendant la course ou la marche, et pivote pour consulter l'écran facilement.", ["Fixation : bande auto-agrippante", "Support orientable", "Tailles : X6, X7 ou X8 selon le téléphone", "Coloris : noir"]),
  "1370289089768722432": { reject: DOUBLON },
  "2504160843511607700": { reject: RADIO },

  "2504100659071623700": { reject: PRIX },
  "2501070648231618200": { reject: PRIX },
  "2507040820331608600": t("Lanterne de camping étanche transformable en lampe de table", "Lampe 5000 mAh à variation continue, en blanc, gris ou vert.", "Cette lanterne étanche éclaire la table de camping, se transforme en lampe torche et accompagne vos soirées en extérieur.", ["Matières : ABS, PC, aluminium, silicone", "Batterie : 5000 mAh", "Modes : lampe de table à variation continue, lampe torche", "Coloris : blanc, gris ou vert"]),
  "1687813898965098496": { reject: RADIO },
  "2412170224001614800": { reject: PRIX },

  "1474935761911549952": t("Phare de VTT à capteur de lumière", "Éclairage avant rechargeable 1200 mAh, allumage automatique selon la luminosité.", "Ce phare de vélo s'allume automatiquement à la tombée de la nuit ou dans un tunnel, pour rouler en sécurité sans y penser.", ["Dimensions : environ 110 × 45 × 75 mm", "Batterie : 1200 mAh, rechargeable", "Matières : alliage d'aluminium et ABS", "Capteur de luminosité"]),
  "1391336329786298368": { reject: "produit d'une marque tierce" },
  "1436508418675445760": { reject: "éclairage de véhicule motorisé non homologué" },
  "9A25437B-0519-4331-90F6-45FD4839011A": t("Selle de vélo de route légère et confortable", "Selle évidée en polyuréthane, largeur 143 mm.", "Cette selle évidée soulage les points de pression pour rouler plus confortablement sur route comme en VTT.", ["Matière : polyuréthane", "Largeur : 143 mm", "Forme évidée au centre"]),
  "1622522672619991040": { reject: INFO },

  "1740629449336430592": { reject: INFO },
  "1706132539473141760": t("Jeu de dames géant", "Plateau de 66 × 66 cm et pions géants, en 4 coloris.", "Ce jeu de dames grand format se déploie au sol ou sur une table pour des parties conviviales en famille ou entre amis.", ["Plateau : 66 × 66 cm", "Pions grand format", "Coloris : blanc et vert, rouge, bleu ou marron"]),
  "1762659112304775168": { reject: DOUBLON },
  "E1A52D48-EF75-45BB-A8A9-D8ECAC5C7B9B": { reject: HORS_SUJET },
  "2406160747111621100": { reject: HORS_SUJET },

  "2603050338231605200": { reject: PRIX },
  "2602050702511633800": { reject: PRIX },
  "2602271515581634500": t("Vase en céramique blanc laiteux au style nordique", "Vase bas aux lignes ondulées, pour le salon, la chambre ou le bureau.", VASE, ["Matière : céramique", "Coloris : blanc laiteux", "Forme basse"]),
  "2602230619141630900": t("Vase en céramique minimaliste", "Vase à poser au style moderne épuré.", VASE, ["Matière : céramique", "Style : minimaliste moderne"]),
  "2083391907489243137": t("Vase sculptural empilé imprimé en 3D", "Vase texturé à formes géométriques superposées, idéal pour fleurs séchées.", VASE, ["Fabrication : impression 3D", "Texture côtelée et partie sphérique mate", "Usage conseillé : fleurs séchées"]),

  "1793177997495771136": t("Bracelet chaîne magnétique en acier pour montre connectée", "Bracelet en maille métallique à fermoir aimanté, boîtiers de 38 à 49 mm.", "Ce bracelet de remplacement en maille métallique se règle et se ferme par aimant. Vérifiez la taille de votre boîtier avant de commander.", ["Matière : métal", "Fermoir magnétique", "Tailles de boîtier : 38/40/41 mm ou 42/44/45/49 mm", "Coloris : argent, noir, or rose ou bleu"]),
  "1520685169475334144": { reject: DOUBLON },
  "2412240747011620900": { reject: PRIX },
  "7A04B29A-E4DF-4E30-8F47-49A21C44E08E": { reject: HORS_SUJET },
  "13C420EE-7479-4890-9D84-F67ABED94969": { reject: HORS_SUJET },

  "E6015842-4DF7-4639-85E1-2B161EAB354A": { reject: PRIX },
  "1453659208246497280": t("Set de 32 pinceaux de maquillage", "Pinceaux à poils souples pour le teint, la poudre et les yeux.", PINCEAUX, ["Contenu : 32 pinceaux", "Poils : fibres synthétiques souples", "Finitions : bois naturel ou champagne"]),
  "1697843303196139520": { reject: PRIX },
  "1561901701215563776": t("Set de pinceaux de maquillage en fibres PBT", "Pinceaux sombres à fibres synthétiques douces.", PINCEAUX, ["Poils : fibres PBT", "Coloris : foncé"]),
  "2605280941221629000": t("Set de 20 pinceaux de maquillage", "Pinceaux à virole aluminium, coloris marron.", PINCEAUX, ["Contenu : 20 pinceaux", "Coloris : marron"]),

  "2BF8F3B5-02D7-40DE-9C5D-A8DAE140FC37": t("Support de tablette pour appuie-tête de voiture", "Support universel pour téléphone ou tablette à fixer à l'arrière du siège.", "Ce support se fixe sur l'appuie-tête pour que les passagers arrière regardent un film ou suivent la navigation confortablement.", ["Fixation : appuie-tête", "Compatible téléphones et tablettes"]),
  "1870113284956483585": t("Crochets d'appuie-tête pour voiture", "Crochets à fixer sur les tiges d'appuie-tête pour suspendre sacs et courses.", "Ces crochets se clipsent sur les tiges de l'appuie-tête et offrent un rangement pratique pour sacs à main, sacs de courses ou vêtements.", ["Fixation : tiges d'appuie-tête", "Usage : sacs, courses, vêtements"]),
  "2605050559171609300": { reject: PRIX },
  "1792484322541314048": t("Boîte de rangement pour interstice de siège auto", "Vide-poche de 1 L qui se glisse entre le siège et la console, en 4 coloris.", "Ce vide-poche comble l'espace entre le siège et la console pour garder téléphone, clés et petites affaires à portée de main.", ["Contenance : 1 L", "Coloris : noir, gris marbré, bleu étoilé ou gris nuage"]),
  "1359320012602609664": { reject: DOUBLON },

  "2512050255571614300": t("Lampe clip pour lunettes rechargeable", "Petite lampe tactile qui se fixe sur la branche des lunettes, recharge USB-C.", "Cette mini-lampe se clipse sur vos lunettes pour éclairer lecture, bricolage ou pêche de nuit, les mains libres.", ["Puissance : 5 W", "Commande tactile", "Recharge USB-C", "Coloris : jaune ou bleu"]),
};
