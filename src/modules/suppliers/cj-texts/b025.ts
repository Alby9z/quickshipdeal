import type { CjText } from "./index";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

const DOUBLON = "doublon fonctionnel d'un produit déjà retenu";
const MARQUE = "accessoire dédié à une marque tierce ou marque citée dans le titre ou les variantes";
const INSUFFISANT = "informations CJ insuffisantes ou incohérentes pour rédiger une fiche fiable";
const PRIX = "prix très au-dessus du marché pour ce type de produit";
const HORS = "hors sujet pour la boutique ou la sous-catégorie";
const VETEMENT = "vêtement : hors de l'offre de la boutique (tailles asiatiques, retours fréquents)";

/** Lot 25 : jouets pour chien, camping, échecs, téléphones, informatique, papeterie, bijoux (données CJ relues le 02/12/2026). */
export const B025: Record<string, CjText> = {
  "1821110543336755200": t("Cordes à nœuds en coton pour chien", "Lot de 2 ou 5 jouets à tirer et à mâcher.", "Ces cordes à nœuds en coton naturel servent aux jeux de tir à la corde, de lancer et de rapport, et occupent votre chien pendant la mastication.", ["Matière : coton naturel", "Lot de 2 (couleurs aléatoires) ou de 5 (5 couleurs)", "Usage : tir à la corde, lancer, mastication", "Jouet à utiliser sous surveillance"]),
  "2120528955322724354": { reject: INSUFFISANT },
  "2127690973233713154": { reject: INSUFFISANT },
  "2090990380274925570": { reject: INSUFFISANT },
  "621513AB-5F2B-44BF-8993-2114B61B9CDE": { reject: VETEMENT },
  "1468762787185561600": { reject: VETEMENT },
  "1370617163081191424": { reject: VETEMENT },
  "2512081032041634200": { reject: VETEMENT },
  "601776A1-72CC-4DE3-B307-8B495A2412F2": t("Set de casseroles de camping en aluminium dur", "Deux casseroles et une poêle emboîtables pour le bivouac.", "Ce set de cuisine de camping s'emboîte pour un rangement compact dans le sac : de quoi faire bouillir l'eau et cuisiner pendant vos randonnées.", ["Matière : aluminium dur anodisé", "Grande casserole : 168 × 93 mm", "Casserole moyenne : 155 × 77 mm", "Poêle : 175 × 39 mm"]),
  "1428560863832444928": { reject: "ensemble avec réchaud à combustible : conformité non attestée" },
  "1634744488449028096": { reject: DOUBLON },
  "1611253913670397952": { reject: "réchaud à gaz : appareil réglementé (règlement UE 2016/426), conformité non attestée" },
  "826DD141-8ECA-4148-90B5-57FF88A9C77D": { reject: PRIX },
  "2611150750591613800": t("Jeu d'échecs magnétique en métal avec coffret", "Pièces en alliage de zinc et coffret en cuir, 6 finitions.", "Ce jeu d'échecs aux pièces métalliques aimantées se range dans un coffret en cuir : un bel objet à offrir comme à jouer.", ["Pièces : alliage de zinc, hauteur maximale 64 mm", "Pièces magnétiques", "Coffret en cuir", "Finitions : or rose, argent, doré, noir canon", "Poids : environ 1,5 kg"]),
  "2611040318421630900": { reject: DOUBLON },
  "2607310714341623800": t("Jeu de backgammon et d'échecs de voyage", "Plateau roulable en suédine et pions en acrylique.", "Ce jeu 2 en 1 se roule comme une trousse pour emporter échecs et backgammon partout, en voyage comme en pique-nique.", ["Plateau : suédine double couche", "Pions : acrylique", "Coloris : bleu ou noir", "Poids : environ 290 g"]),
  "2602110649301630300": t("Raclette à vitres extensible en silicone", "Raclette à lame silicone et manche démontable jusqu'à 1,4 m.", "Cette raclette à manche extensible nettoie vitres, miroirs et parois de douche jusqu'en hauteur, sans traces.", ["Lame : silicone, 30,5 ou 32 cm", "Manche : acier inoxydable, jusqu'à 1,2 ou 1,4 m", "Démontable", "Coloris : noir ou gris clair"]),
  "2606240833091633300": { reject: HORS },
  "2608031319491614700": { reject: HORS },
  "2108081362021462017": { reject: "appareil électrique rechargeable : conformité CE non attestée par CJ" },
  "06ADDE53-5875-44AF-8651-E1E9220ADB51": t("Support de téléphone à pince pour bureau", "Bras orientable à fixer au bord d'une table ou d'une tête de lit.", "Ce support à pince tient votre téléphone à hauteur des yeux pour regarder une vidéo ou passer un appel les mains libres, au bureau comme au lit.", ["Finition : aluminium anodisé", "Largeur de pince téléphone : 64 à 90 mm", "Pince de fixation : environ 90 mm", "Coloris : noir ou blanc"]),
  "5D3D08E5-2F8C-40E4-8CCD-0B6B2548C789": t("Support de téléphone en X pour vélo", "Fixation métallique pour guidon, téléphones de 3,5 à 6,5 pouces.", "Ce support en X maintient fermement votre téléphone sur le guidon pour suivre votre itinéraire à vélo ou à trottinette.", ["Matière : métal", "Téléphones compatibles : 3,5 à 6,5 pouces", "Fixation sur guidon"], "sport-cyclisme-et-mobilite"),
  "1624647288654147584": t("Support pliable en aluminium pour téléphone ou tablette", "Pupitre réglable, modèle téléphone ou tablette jusqu'à 13 pouces.", "Ce support pliable en aluminium place votre téléphone ou votre tablette à bonne hauteur sur le bureau, puis se replie dans un sac.", ["Matière : alliage d'aluminium", "Modèle tablette : 115 × 126 × 43 mm, jusqu'à 13 pouces", "Modèle téléphone : jusqu'à 7 pouces", "Coloris : gris foncé"]),
  "1553660172487372800": { reject: MARQUE },
  "2609170813271622300": t("Housse d'ordinateur en cuir avec pochette chargeur", "Housse universelle avec compartiment pour chargeur, noire ou marron.", "Cette housse en cuir protège votre ordinateur portable et garde le chargeur à portée de main dans sa pochette dédiée.", ["Matière : cuir", "Format universel", "Pochette pour chargeur (double ou triple)", "Coloris : noir ou marron", "Poids : environ 1 kg"]),
  "1485428992713560064": { reject: MARQUE },
  "2604160354221618100": t("Sacoche d'ordinateur avec sangle de valise", "Housse légère à glisser sur la poignée d'une valise.", "Cette sacoche légère se fixe sur la poignée télescopique de votre valise pour garder votre ordinateur à portée de main en voyage.", ["Doublure : polyester", "Sangle de fixation sur valise", "Usage : voyages d'affaires", "Coloris : noir ou gris argent"]),
  "1635469367502712832": { reject: PRIX },
  "2119364324811849729": { reject: MARQUE },
  "2119365619740295169": { reject: MARQUE },
  "0A56E38B-7E30-4E75-91DB-950D7FBE0F4A": { reject: HORS },
  "2119860888220516353": { reject: HORS },
  "2505150933231620200": t("Coffret de stickers et rubans décoratifs paysages", "Assortiment de stickers en PET mat pour carnets et journaux.", "Ce coffret de stickers illustrés de paysages décore carnets, bullet journals, agendas et cartes faites main.", ["Matière : PET mat", "Impression illustrée", "3 coffrets au choix : ambiance bleue, conte de fées ou grand monde"]),
  "1583365613911814144": t("Lot de 5 masking tapes dorés « Spring Fragrance »", "Rubans adhésifs en papier imprimés avec dorure, 27 mm × 5 m.", "Ces cinq rouleaux de masking tape aux motifs printaniers rehaussés de dorure embellissent carnets, emballages cadeaux et scrapbooking.", ["5 rouleaux", "Largeur : 27 mm", "Longueur : 5 m par rouleau", "Impression haute définition et dorure partielle"]),
  "2610130824441635200": { reject: MARQUE },
  "1738433744131858432": { reject: INSUFFISANT },
  "4F409C94-986D-41EB-AE9C-E6B76364F516": { reject: INSUFFISANT },
  "1691277822914351104": t("Présentoir à bijoux en forme de cerf", "Porte-bijoux à bois de cerf avec plateau et tiroir.", "Ce présentoir en forme de cerf accroche colliers et boucles d'oreilles à ses bois, avec un plateau et un petit tiroir pour les bagues.", ["3 éléments démontables : plateau, bois de cerf, tiroir", "Usage : colliers, boucles d'oreilles, bagues", "Coloris : blanc, gris, rose, vert ou noir"], "mode-bijoux"),
  "2088574318172106754": t("Porte-lunettes tête de mort avec vide-poche", "Support de lunettes sculpté style gothique, imprimé en 3D.", "Ce porte-lunettes en forme de crâne garde vos lunettes à portée de main et réunit petits objets dans son vide-poche, sur un bureau ou une table de nuit.", ["Fabrication : impression 3D", "Style : gothique", "Vide-poche intégré"], "maison-decoration-interieure"),
  "2606040113111626900": t("Boîte à bijoux à couvercle magnétique", "Coffret de rangement pour bagues, pendentifs ou bracelets.", "Ce coffret à couvercle aimanté range et présente vos bijoux selon le modèle choisi : bagues, pendentifs, bracelets ou parure complète.", ["Dimensions : 250 × 155 × 55 mm", "Fermeture : couvercle magnétique", "Modèles : bagues, pendentifs, bracelets ou parure", "Coloris : orange, vert brumeux ou rose pâle"], "mode-bijoux"),
};
