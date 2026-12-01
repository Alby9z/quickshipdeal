import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes pour rédiger une fiche fiable";
const SECTEUR = "appareil sur secteur : conformité CE (basse tension) non attestée";
const EMS = "masseur à impulsions (électrostimulation) : hors catalogue";
const TOUR = "outillage professionnel de tour (usinage) : hors sujet";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});
const PINCEAUX = "Ce set de pinceaux couvre toutes les étapes du maquillage : teint, poudre, blush et yeux. Lavez les pinceaux régulièrement à l'eau tiède savonneuse et laissez-les sécher à plat.";

/** Lot 17 : jeux, pinceaux de maquillage, coiffure, bien-être, imperméables, mesure, atelier (données CJ relues le 01/12/2026). */
export const B017: Record<string, CjText> = {
  // Loisirs
  "1728726763313827840": t("Set de dés polyédriques en métal", "Dés de jeu de rôle en alliage de zinc, nombreux coloris.", "Ce set de dés polyédriques en métal apporte du poids et du style à vos parties de jeux de rôle et de société.", ["Matière : alliage de zinc", "Set de dés polyédriques (dont dé à 20 faces)", "Finitions : or antique, vert pailleté, cuivre et saphir, nickel noir, dégradé violet-bleu…"]),
  "79154C58-6152-459F-99E7-4E97F0EE7396": { reject: PRIX },
  "1738406056935563264": { reject: PRIX },
  "1707270838032015360": t("Dés à 6 faces en métal", "Dés de jeu en alliage à angles droits, en 6 coloris.", "Ces dés en métal donnent une touche originale à vos jeux de société.", ["Matière : alliage", "Dés à 6 faces, angles droits", "Coloris : bleu nacré, vert, rouge, orange, violet ou bleu pailleté"]),
  "1707261492627779584": { reject: PRIX },
  "1659011892611911680": { reject: PRIX },
  "1727500644770123776": t("Set de 7 dés en résine", "Dés polyédriques en résine pour jeux de rôle et de société.", "Ce set de 7 dés en résine réunit tous les dés nécessaires aux jeux de rôle.", ["Matière : résine", "Contenu : 7 dés polyédriques"]),
  "1720712955962068992": { reject: DOUBLON },

  // Pinceaux de maquillage
  "1356498939100139520": t("Set de 10 pinceaux de maquillage en tube", "Pinceaux pour le teint et les yeux, présentés dans un tube de rangement.", PINCEAUX, ["Contenu : 10 pinceaux", "Rangement : tube", "5 assortiments au choix"]),
  "5E88F226-3C05-4F11-B0B9-260513392C39": t("Set de 9 pinceaux de maquillage", "Pinceaux à poils en nylon et manche long en plastique.", PINCEAUX, ["Contenu : 9 pinceaux", "Poils : nylon", "Manche : plastique, long"]),
  "49916D21-1156-4092-B276-C3AF88FF69F3": t("Set de pinceaux de maquillage « élan de Noël »", "Pinceaux à fibres douces, décor festif.", PINCEAUX, ["Poils : fibres synthétiques douces", "Décor : élan de Noël"]),
  "DDAB9751-76AC-44E3-A8EF-A94833D1CA05": t("Set complet de pinceaux de maquillage", "Pinceaux en fibres synthétiques, 8 ou 9 pièces selon le coloris.", PINCEAUX, ["Poils : fibres synthétiques", "Contenu : 8 pièces (rose, bleu, blanc) ou 9 pièces (or, vert)"]),
  "B84E798B-4AEB-4EE2-B9D0-52588AC2A61D": t("Set de 10 pinceaux de maquillage couleurs acidulées", "Pinceaux à manche de 13 cm, avec ou sans trousse.", PINCEAUX, ["Contenu : 10 pinceaux", "Poils : fibres synthétiques", "Longueur du manche : 13 cm", "Trousse en option : 23 × 12 × 3 cm", "Coloris : vert, jaune ou orange"]),
  "A98D7002-F513-463E-8C2E-DF3A2450270D": { reject: PRIX },
  "B62223F0-1B2F-4637-87BE-A0F922B4BD55": t("Set de 5 pinceaux de maquillage de voyage", "Pinceaux compacts en fibres synthétiques, avec pochette en PVC.", PINCEAUX, ["Contenu : 5 pinceaux", "Format nomade, pochette en PVC", "Coloris : noir ou rouge"]),
  "1458008614852759552": t("Miroir de maquillage pliable avec rangement à pinceaux", "Miroir rotatif à 360° avec boîte de rangement, en rose, blanc ou noir.", "Ce miroir pliable pivote à 360° et cache un rangement pour vos pinceaux, pratique pour les retouches à la maison ou en voyage.", ["Matières : ABS, miroir en verre", "Rotation à 360°, pliable", "Rangement pour pinceaux intégré", "Coloris : rose, blanc ou noir"]),
  "2610100339341629100": { reject: DOUBLON },
  "E4A1C2C6-1364-446B-9F3F-5B1317731421": { reject: DOUBLON },
  "2605010300231634400": { reject: PRIX },

  // Coiffure
  "2501160158441610800": { reject: SECTEUR },
  "2505140506521611300": t("Recourbe-cils chauffant rechargeable", "Recourbe-cils électrique compact pour une courbure qui tient, en 3 coloris.", "Ce recourbe-cils chauffant donne une courbure durable à vos cils en quelques secondes. Laissez-le chauffer, puis appliquez-le délicatement à la base des cils.", ["Chauffe électrique, rechargeable", "Coloris : blanc crème, rose ou abricot", "**Précaution** : tenir à distance de l'œil, ne pas utiliser sur des cils irrités"]),
  "1696367651666276352": { reject: SECTEUR },
  "9D861206-6ABC-4AE3-9247-2AF3E9823D23": { reject: DOUBLON },
  "094CC957-A85D-4AAF-AF05-8D67CF207DD8": { reject: SECTEUR },
  "4502292A-94C9-4C7F-A03C-D6EB42CA1F28": { reject: INFO },
  "4141D2F1-6175-4FA0-B297-EF57475D978D": { reject: DOUBLON },

  // Bien-être
  "1421310917785817088": { reject: EMS },
  "2611201004111636400": t("Masseur cervical chauffant à vibrations", "Tour de cou chauffant à vibrations, alimenté en 5 V, en noir ou gris.", "Ce masseur se pose autour du cou et associe chaleur douce et vibrations pour un moment de détente après une longue journée.", ["Fonctions : chaleur et vibrations", "Alimentation : 5 V", "Taille unique", "Coloris : noir ou gris"]),
  "1649309624346095616": { reject: "appareil de beauté à allégations liftantes : hors catalogue" },
  "2512240337211625000": { reject: EMS },
  "1877603238717063169": { reject: INFO },
  "1391239386938609664": t("Coussin nuage pour chien et chat", "Tapis de couchage moelleux de 75 × 46 × 9 cm, pour animaux jusqu'à 20 kg.", "Ce coussin épais en forme de nuage offre un couchage douillet à votre animal, au salon comme dans sa cage.", ["Dimensions : 75 × 46 × 9 cm", "Convient aux animaux de moins de 20 kg"], "animaux-couchages-et-confort"),
  "55990992-B33D-4636-BAD2-136B5B597AFB": t("Tapis de bain antidérapant avec appui-tête", "Tapis de baignoire en PVC à ventouses, 35 × 125 cm, qui fait aussi coussin.", "Ce tapis de baignoire antidérapant se fixe par ventouses et offre un appui-tête confortable pour profiter du bain.", ["Matière : PVC", "Dimensions : 35 × 125 cm", "Fixation par ventouses", "Coloris : blanc"], "maison-salle-de-bain"),
  "1720015669569261568": { reject: "allégations de bien-être (« grounding ») non vérifiables : hors catalogue" },

  // Imperméables
  "996A2921-EB64-49E7-8182-C878D49AFAC1": t("Poncho imperméable pour chien moyen et grand", "Imperméable léger en polyester, tailles 8XL à 12XL, en bleu ou jaune.", "Ce poncho léger protège votre chien de la pluie pendant les promenades et se nettoie facilement.", ["Matière : polyester", "Tailles : 8XL à 12XL", "Coloris : bleu ou jaune"], "animaux-chiens"),
  "E07FF0B4-58E5-40EC-A05E-F4411B912A9E": { reject: "style militaire ou policier : hors charte" },
  "2506180838541604800": t("Imperméable à capuche pour petit chien", "Poncho étanche à capuche, tailles XS à XL, en bleu.", "Ce poncho à capuche garde votre petit chien au sec sous la pluie.", ["Tailles : XS (tour de poitrine 30 cm) à XL", "Capuche intégrée", "Coloris : bleu"], "animaux-chiens"),

  // Mesure et précision
  "1360437153305333760": { reject: DOUBLON },
  "1590939789598142464": { reject: DOUBLON },
  "1380039625900429312": { reject: DOUBLON },
  "1590945145854373888": { reject: DOUBLON },
  "8EA7DA5C-3198-4C64-A28D-1A2F45537C44": { reject: INFO },
  "1591976156587372544": t("Inclinomètre numérique magnétique", "Niveau à affichage numérique des angles, 4 faces aimantées, rechargeable.", "Cet inclinomètre affiche l'angle exact d'une surface et se fixe sur les pièces métalliques grâce à ses faces aimantées.", ["Affichage numérique de l'inclinaison", "4 faces magnétiques", "Batterie lithium 3,7 V rechargeable", "Coloris : noir"]),
  "1986003341189185538": { reject: PRIX },
  "1446392829940207616": { reject: "chargeur à prise américaine : non utilisable en France" },

  // Atelier
  "1528617541491503104": { reject: TOUR },
  "1423578651819118592": { reject: TOUR },
  "1497427419047530496": { reject: TOUR },
  "1648200236961107968": { reject: "outil d'horlogerie : hors sujet" },
  "1381494550685683712": { reject: "accessoire pour le tabac : hors charte" },
  "1534870125042741248": { reject: TOUR },
  "2408170512451602200": { reject: "allégation de désinfection non vérifiable" },
  "1419202383438811136": { reject: TOUR },
};
