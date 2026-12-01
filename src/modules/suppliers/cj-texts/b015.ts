import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes pour rédiger une fiche fiable";
const ALLEGATIONS = "appareil de beauté à allégations (amincissant, liftant, blanchissant) non vérifiables : hors catalogue";
const HORS_SUJET = "article hors sujet pour cette sous-catégorie";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

/** Lot 15 : loisirs, mobilier, soin, objets pratiques, sécurité, atelier (données CJ relues le 01/12/2026). */
export const B015: Record<string, CjText> = {
  // Loisirs
  "A5A8ECB8-5627-4A30-9E6E-EA01B23A6A50": { reject: DOUBLON },
  "1611563044188991488": { reject: DOUBLON },
  "2604140627241628000": { reject: "produit personnalisé (photo du client) : non géré par la boutique" },

  // Mobilier et accessoires
  "1703055389602238464": t("Trousse de rangement pour câbles et chargeurs", "Pochette déperlante à poignée élargie, pour câbles, chargeurs et petits accessoires.", "Cette trousse garde câbles, chargeurs, clés USB et écouteurs bien rangés, au bureau comme en voyage.", ["Déperlante", "Poignée élargie et renforcée", "Coloris : gris ou noir"], "quotidien-objets-pratiques"),
  "1478759257003397120": { reject: PRIX },
  "1427177258300346368": t("Patère murale en laiton massif, 3 à 6 crochets", "Porte-manteau mural en cuivre finition laiton brossé ou noir, charge 20 kg.", "Cette patère murale robuste accueille manteaux, sacs et chapeaux dans l'entrée ou la chambre, avec une finition élégante.", ["Matière : cuivre, finition laiton brossé ou noir", "Charge maximale : 20 kg", "Modèles : 3, 4, 5 ou 6 crochets"]),
  "2116397284637990914": t("Boîte à mouchoirs en bois massif avec rangements", "Boîte à mouchoirs avec compartiments arrière pour télécommandes, lunettes et stylos.", "Cette boîte en bois massif réunit les mouchoirs à l'avant et de petits compartiments à l'arrière pour garder la table basse ou le bureau en ordre.", ["Matière : bois massif", "Compartiment à mouchoirs à l'avant", "Rangements cloisonnés à l'arrière (télécommande, lunettes, stylos)"], "maison-mobilier-et-accessoires"),

  // Soin et hygiène
  "4A11F67E-FAAE-40C6-B744-228B3514FEF2": { reject: ALLEGATIONS },
  "969859D5-BE43-41BC-A327-B18D04425E64": { reject: ALLEGATIONS },
  "1740580132445761536": { reject: ALLEGATIONS },
  "10E81C13-F968-411F-908F-18D28F359C2D": { reject: ALLEGATIONS },
  "F7FD4079-5339-47E9-BB5C-7F1AD4B97B6B": { reject: INFO },
  "1740908644834742272": { reject: ALLEGATIONS },
  "1547870285351890944": { reject: PRIX },
  "2603270230251614600": { reject: "masseur à impulsions (électrostimulation) : hors catalogue" },
  "FF7A341D-AFC1-4128-8C56-464D842585E3": t("Kit d'entretien et de réglage pour guitare", "Trousse d'outils en métal pour entretenir et régler votre guitare.", "Ce kit réunit les outils utiles pour entretenir, régler et réparer votre guitare à la maison.", ["Matière : métal", "Usage : entretien et réglage des instruments à cordes"], "sport-loisirs-et-detente"),
  "5E146560-1FF5-4512-B803-16F435AE8935": { reject: "produit cosmétique (huile et crème) : hors catalogue" },
  "1406794857825046528": t("Râpe électrique pour pieds rechargeable", "Ponceuse à rouleau pour adoucir les talons et retirer les callosités, recharge USB.", "Cette râpe électrique élimine en douceur les peaux sèches et les callosités des talons, pour des pieds plus doux.", ["Usage : callosités et peaux sèches des pieds", "Recharge USB", "Coloris : bleu ou rouge"]),
  "1391702809019289600": { reject: DOUBLON },

  // Objets pratiques
  "2119858891874291713": { reject: INFO },
  "2606030628261616700": { reject: "accessoire de soin à visée thérapeutique : hors catalogue" },
  "1376116456906952704": t("Sac isotherme pour boîte repas", "Sac à déjeuner doublé d'aluminium, 2 tailles et 5 coloris.", "Ce sac isotherme garde votre repas au frais ou au chaud jusqu'à la pause déjeuner, au bureau comme en sortie.", ["Tissu : polyester, doublure aluminium épaisse", "Petit : 24 × 19 × 25 cm, 0,32 kg", "Grand : 27 × 16 × 36 cm, 0,38 kg", "Coloris : jaune, gris, bleu marine, bleu vintage ou rose"]),
  "428F4507-E8C5-41F5-B172-C44DA9D2AA28": { reject: DOUBLON },
  "1668524255753019392": t("Glacière souple étanche 22 L", "Sac isotherme en tissu Oxford, 37 × 22 × 28 cm, en bleu foncé ou gris.", "Ce grand sac isotherme emporte repas et boissons pour un pique-nique, une journée à la plage ou un long trajet.", ["Matière : polyester (tissu Oxford)", "Contenance : 22 L", "Dimensions : 37 × 22 × 28 cm", "Coloris : bleu foncé ou gris"]),
  "E0440FC3-FCAE-4B29-8C16-0054FABC0311": { reject: DOUBLON },
  "6D1F5BC7-F6E7-415F-AA11-D90650324E34": { reject: DOUBLON },
  "1492374407715360768": { reject: INFO },
  "2606111202491608700": { reject: PRIX },

  // Sécurité
  "1599683588906299392": { reject: "serrure électronique (versions Bluetooth et télécommande) : informations CJ insuffisantes" },
  "0170D405-039C-49E8-BE9E-A91088086E86": { reject: PRIX },
  "1565694878447841280": { reject: HORS_SUJET },
  "2601050648131636700": t("Antivol pliable à code pour vélo", "Antivol articulé en acier allié, avec support de fixation, 633 g.", "Cet antivol pliable se replie en un bloc compact fixé au cadre et s'ouvre par code, sans clé à emporter.", ["Matières : acier allié et ABS", "Dimensions plié : 200 × 73 × 50 mm", "Poids : environ 633 g avec support", "Ouverture : code", "Coloris : noir"]),
  "15883C7B-7354-47C1-964D-B3B87C7BD9C8": t("Antivol pliable pour VTT, à clé ou à code", "Antivol articulé en acier Q235, diamètre intérieur d'environ 21 cm.", "Cet antivol pliable sécurise votre vélo sur un arceau ou un poteau, puis se replie pour le transport.", ["Matière : acier Q235", "Dimensions plié : environ 65 × 185 mm", "Diamètre intérieur : environ 210 mm", "Ouverture : clé ou code selon le modèle"]),
  "1478205759031480320": { reject: "objet décoratif hors sujet pour la sécurité" },
  "1556577660686577664": { reject: INFO },
  "1607635287478382592": t("Sac à dos antivol à cadenas pour ordinateur 15,6 pouces", "Sac à dos en tissu Oxford déperlant, fermeture à cadenas à code.", "Ce sac à dos protège votre ordinateur et vos affaires en déplacement : ses fermetures se bloquent par cadenas à code.", ["Matière : tissu Oxford, doublé", "Compatible ordinateur 15,6 pouces", "Rangements : poche zippée, poche téléphone", "Déperlant", "Coloris : noir, câble gris acier ou noir"]),
  "1480747558899945472": { reject: "objet décoratif hors sujet pour la sécurité" },

  // Organisation de l'atelier
  "274ED52D-706D-4F53-8926-233D6CFA63D5": { reject: "trousse à couteaux de cuisine : hors charte" },
  "1601058822318206976": { reject: "accessoire dédié à une marque tierce (drone DJI)" },
  "2610310715561634000": t("Sac à outils en toile, 16 L", "Sac de rangement robuste de 34 × 17 × 28 cm, en beige, vert armée ou noir.", "Ce sac à outils ouvert garde vos outils à main à portée de main et se transporte facilement d'un chantier à l'autre.", ["Dimensions : 34 × 17 × 28 cm", "Contenance : 16 L", "Coloris : beige, vert armée ou noir"]),
  "1744890577805651968": t("Trousse à outils enroulable pour le camping", "Trousse en polyester à rangements multiples, 37 × 22 cm déployée.", "Cette trousse enroulable range outils, piquets et petits accessoires pour le camping, l'atelier ou la voiture.", ["Matière : polyester", "Déployée : 37 × 22 × 11 cm ; repliée : 37 × 11 × 11 cm", "Coloris : marron automne ou noir"]),
  "1363754087518179328": { reject: HORS_SUJET },
  "2602280859011606700": { reject: "équipement tactique : hors charte" },
  "2119895183924318209": { reject: PRIX },
  "1506801943124127744": { reject: PRIX },
  "2605030333141623400": { reject: INFO },
};
