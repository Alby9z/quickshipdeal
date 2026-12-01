import type { CjText } from "./index";

const EPI_SOLAIRE = "lunettes de soleil (EPI) : marquage CE et catégorie de filtre (EN ISO 12312-1) non attestés par CJ, à vérifier avant publication";
const CAMERA = "lunettes à caméra intégrée : risque d'enregistrement à l'insu des personnes, hors catalogue";
const RAYONNEMENT = "détecteur de rayonnements ionisants : appareil de mesure hors catalogue";

const solaire = (name: string, short: string, intro: string, specs: string[]): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  hold: EPI_SOLAIRE,
});

/** Lot 6 : sacs, lunettes de soleil, linge de maison, sécurité (données CJ relues le 01/12/2026). */
export const B006: Record<string, CjText> = {
  // Sacs et bagagerie
  "D4BD7551-10BE-4D2A-92D0-39465831A515": {
    name: "Sac bandoulière arrondi « dumpling »",
    short: "Sac souple à bandoulière réglable, assez grand pour un smartphone de 6,5 pouces.",
    description: "Ce sac aux formes arrondies se porte en bandoulière et range l'essentiel de la journée, avec plusieurs poches pour s'organiser.\n\n**Caractéristiques**\n- Poches : compartiment principal, poche plaquée intérieure, poche zippée cachée, poche au dos\n- Contenance : smartphone jusqu'à 6,5 pouces\n- Bandoulière : environ 80 cm, réglable sur 6 crans\n- Coloris : noir ou blanc",
  },
  "56F9480D-58F8-4904-9780-804A0B7E3096": {
    name: "Sac cabas bandoulière femme format A4",
    short: "Grand sac en simili-cuir de 33 × 27 cm, qui accueille un magazine A4, un parapluie et le portefeuille.",
    description: "Ce sac spacieux en simili-cuir se porte à l'épaule ou en bandoulière et transporte facilement les affaires de la journée.\n\n**Caractéristiques**\n- Matière : PU, doublure polyester\n- Dimensions : 33 × 15 × 27 cm\n- Contenance : format A4, téléphone, portefeuille, parapluie\n- Coloris : rouge, bleu roi, marron ou noir",
  },
  "7BC080B9-E3E5-43FD-9A54-0690DDC4C66E": {
    name: "Sac selle bandoulière en cuir de vache",
    short: "Petit sac ovale en cuir à surpiqûres apparentes, fermeture à rabat.",
    description: "Ce sac de forme selle en cuir de vache, souligné de surpiqûres apparentes, se porte à l'épaule ou en bandoulière.\n\n**Caractéristiques**\n- Matière : cuir de vache, doublure polyester-coton\n- Forme ovale, fermeture à fermoir\n- Coloris : noir, bordeaux ou jaune",
  },
  "6C227730-256F-4E77-A5E8-3205E338772F": {
    name: "Petit sac bandoulière rétro en cuir de vache",
    short: "Sac vertical zippé en cuir pleine fleur, 17 × 18,5 cm, pour téléphone et papiers.",
    description: "Ce petit sac au style rétro en cuir de vache pleine fleur garde à portée de main téléphone, cartes et clés.\n\n**Caractéristiques**\n- Matière : cuir de vache pleine fleur\n- Dimensions : 17 × 5,5 × 18,5 cm\n- Fermeture éclair\n- Coloris : café, noir ou marron",
  },
  "F4C7C78B-FEDE-49CC-AF0B-D4C64C21BBDF": {
    name: "Sac bandoulière en simili-cuir texturé",
    short: "Sac à porter à l'épaule ou en bandoulière, sangle de 118 cm, 5 coloris.",
    description: "Ce sac en simili-cuir texturé se porte à l'épaule ou en bandoulière pour un look du quotidien.\n\n**Caractéristiques**\n- Matière : simili-cuir PU\n- Sangle : 118 cm\n- Coloris : jaune, noir, vert, rose ou bordeaux",
  },
  "63DE74C5-6FB7-4763-9511-787DA779F8D9": {
    name: "Sac banane homme en cuir de vache",
    short: "Sac à porter à la taille, sur la poitrine ou en bandoulière, 24 × 14,5 × 5 cm.",
    description: "Ce sac en cuir de vache pleine fleur se porte à la taille, sur la poitrine ou en bandoulière, pour garder téléphone et portefeuille sur soi.\n\n**Caractéristiques**\n- Matière : cuir de vache pleine fleur\n- Dimensions : 24 × 14,5 × 5 cm (mesure manuelle, à 1 cm près)\n- Port : taille, poitrine ou bandoulière\n- Coloris : marron clair, marron ou marron foncé",
  },
  "D65CBFEA-B086-4154-A7F2-09E53F8E39BE": {
    name: "Sacoche bandoulière homme pour tablette",
    short: "Sacoche en Oxford noire de 28 cm de haut, pour iPad, téléphone et portefeuille.",
    description: "Cette sacoche se porte en bandoulière au bureau, en déplacement ou le week-end et accueille une tablette.\n\n**Caractéristiques**\n- Matière : Oxford et PVC, doublure polyester\n- Dimensions : 18 × 12 × 28 cm\n- Contenance : tablette, téléphone, portefeuille\n- Coloris : noir",
  },
  "7C787820-C7A6-4E3F-A008-487EEDA661ED": {
    name: "Sac bandoulière multipoche en simili-cuir",
    short: "Sac organisé avec 2 compartiments zippés et poches intérieures, 26 × 19,4 cm.",
    description: "Ce sac bandoulière range méthodiquement téléphone, portefeuille, carnet et trousse de maquillage grâce à ses compartiments.\n\n**Caractéristiques**\n- Matière : PU\n- Dimensions : base de 26 cm, hauteur 19,4 cm\n- 2 compartiments zippés, poche plaquée intérieure, poche zippée\n- Coloris : doré, bordeaux, vert, rose ou noir",
  },
  "1563770284157710336": {
    name: "Sac cabas en laine vert perroquet",
    short: "Tote bag ouvert orné de rivets, 35 × 30 × 10 cm.",
    description: "Ce cabas en laine à la couleur vive et aux rivets décoratifs accompagne les courses comme les sorties.\n\n**Caractéristiques**\n- Matière : laine\n- Dimensions : 35 × 30 × 10 cm\n- Fermeture : ouvert\n- Coloris : vert perroquet",
  },

  // Lunettes de soleil : textes prêts, publication suspendue au marquage CE
  "871DF422-484A-4454-A27A-FFBDD65CDFE4": solaire("Lunettes de soleil polarisées photochromiques sport", "Verres en verre polarisés qui s'adaptent à la luminosité, UV400.", "Ces lunettes de sport à verres polarisés et photochromiques s'assombrissent avec la luminosité pour un confort visuel constant.", ["Verres : verre, polarisés, photochromiques", "Monture : plastique et métal", "Protection : UV400", "Transmission de la lumière visible : 15 à 45 %"]),
  "682F8423-082F-452B-8E94-D0744A20A0E3": { reject: CAMERA },
  "1631956748997242880": solaire("Lunettes de soleil rondes polarisées pour la conduite", "Monture ronde en acétate, verres TAC polarisés de catégorie 1, UV400.", "Ces lunettes à monture ronde et verres polarisés clairs conviennent à la conduite par luminosité modérée.", ["Verres : TAC, polarisés, catégorie 1 (teinte légère)", "Monture : acétate", "Protection : UV400", "Coloris : léopard et doré, ou noir et gris"]),
  "1636199701559128064": solaire("Lunettes de soleil polarisées monture TR90", "Monture légère TR90, verres résine, mixte.", "Ces lunettes mixtes associent une monture légère et souple en TR90 à des verres polarisés.", ["Verres : résine, polarisés, anti-UVA", "Monture : TR90", "Largeur de verre : 55 mm", "Mixte"]),
  "1554042396965613568": solaire("Lunettes de soleil carrées polarisées UV400", "Monture carrée mixte, verres TAC polarisés en 5 teintes.", "Ces lunettes carrées mixtes réduisent les reflets grâce à leurs verres polarisés.", ["Verres : TAC, polarisés", "Protection : UV400", "Teintes : gris, rouge, bleu glacier, vert ou thé"]),
  "1657269779738144768": solaire("Lunettes de soleil polarisées tendance mixtes", "Monture en plastique, 5 coloris dont écaille et vert olive.", "Ces lunettes mixtes au style affirmé ont des verres polarisés qui atténuent les reflets.", ["Verres : polarisés", "Monture : plastique", "Coloris : noir et gris, écaille et gris, dégradé thé, vert olive, monture blanche et branches noires"]),
  "DFB01ABE-C8E4-49B1-A4CC-126F17EDC6C7": solaire("Lunettes de conduite polarisées photochromiques", "Monture métal, verres TAC qui foncent au soleil, UV400.", "Les verres photochromiques de ces lunettes de conduite foncent au soleil et s'éclaircissent à l'ombre.", ["Verres : TAC, polarisés, photochromiques", "Monture : métal", "Protection : UV400"]),
  "1529305884810293248": solaire("Lunettes de soleil polarisées effet bambou", "Monture ovale effet bois, verres TAC en 5 teintes.", "Ces lunettes à monture ovale effet bois apportent une touche naturelle à vos tenues d'été.", ["Verres : TAC, polarisés", "Monture : plastique effet bois", "Teintes : bleu, noir, rouge, thé ou vert"]),
  "1395305647746191360": solaire("Lunettes de soleil polarisées en bois et métal", "Monture noyer noir et métal, verres TAC, UV400.", "Monture en bois de noyer noir et métal, verres polarisés : des lunettes au style naturel pour la balade ou le vélo.", ["Verres : TAC, polarisés", "Monture : bois et métal (noyer noir)", "Protection : UV400", "Teintes : vert, gris, brun ou rose"]),
  "1510099051075874816": solaire("Lunettes de soleil polarisées forme géométrique", "Monture PC au design anguleux, verres miroir colorés.", "Une monture au design géométrique et des verres polarisés à effet miroir pour un look affirmé.", ["Verres : PC, polarisés", "Monture : PC", "Coloris : monture noire avec verres gris, rouge miroir ou bleu miroir"]),
  "738C12A8-C8B6-4E69-869B-4159128CFE35": solaire("Lunettes de soleil rondes vintage en aluminium-magnésium", "Monture ronde légère, verres polarisés, UV400.", "Ces lunettes rondes au style vintage ont une monture légère en alliage aluminium-magnésium.", ["Verres : polarisés", "Monture : aluminium-magnésium", "Protection : UV400", "Coloris : doré, gun métal, noir, thé ou argent"]),
  "1493393291033579520": solaire("Lunettes de cyclisme polarisées à écran panoramique", "Écran monobloc large, demi-monture, plaquettes de nez réglables.", "Ces lunettes de sport à grand écran protègent du vent et de l'éblouissement à vélo ou en course.", ["Verres : polarisés, écran monobloc", "Demi-monture, plaquettes de nez réglables", "Compatibles avec un insert pour verres correcteurs", "Mixte, 4 coloris"]),
  "1533745806719856640": solaire("Lunettes de soleil rondes rétro en acétate", "Monture pleine en acétate, verres TAC polarisés verts.", "Des lunettes rondes au charme rétro, avec une monture pleine en acétate.", ["Verres : TAC, polarisés, teinte verte", "Monture : acétate, cerclée", "Forme ronde"]),
  "2507060237341603900": { reject: CAMERA },
  "1498924051110957056": solaire("Lunettes de soleil œil-de-chat polarisées effet bois", "Monture œil-de-chat, verres TAC polarisés en 3 teintes.", "Ces lunettes œil-de-chat à monture effet bois allient style féminin et verres polarisés.", ["Verres : TAC, polarisés", "Forme : œil-de-chat", "Teintes : bleu, gris ou brun"]),

  // Linge de maison
  "2611100754301614100": {
    name: "Plaid en maille chenille gris foncé",
    short: "Jeté de canapé tricoté en chenille, doux et chaud.",
    description: "Ce plaid en maille chenille habille un canapé ou un lit et réchauffe les soirées d'hiver.\n\n**Caractéristiques**\n- Matière : polyester (chenille)\n- Motif : uni\n- Coloris : gris foncé",
  },
  "2611131133351617600": { reject: "informations CJ insuffisantes (ni matière ni dimensions)" },
  "2604100747481620000": {
    name: "Plaid en maille chenille à franges",
    short: "Jeté de canapé tricoté à pompons, 127 × 170 ou 127 × 220 cm.",
    description: "Ce plaid en maille chenille, bordé de franges, apporte une touche douillette au salon comme à la chambre.\n\n**Caractéristiques**\n- Matière : polyester\n- Dimensions (franges comprises) : 127 × 170 cm ou 127 × 220 cm\n- Coloris : beige, kaki, jaune citron, cramoisi, caramel…",
  },
  "2610190152071624900": {
    name: "Couverture fraîcheur d'été 170 × 120 cm",
    short: "Plaid léger en nylon effet froid, pour la sieste ou les nuits chaudes.",
    description: "Cette couverture légère au toucher frais convient aux siestes et aux nuits d'été, ou au bureau climatisé.\n\n**Caractéristiques**\n- Matière : polyamide (nylon)\n- Dimensions : 170 × 120 cm\n- Coloris : bleu",
  },
  "2611300545021617700": {
    name: "Couverture en laine unie style japonais",
    short: "Plaid uni de 150 × 200 ou 160 × 200 cm, pour le canapé, le bureau ou l'extérieur.",
    description: "Cette couverture unie au style japonais épuré réchauffe le canapé, le lit ou les pauses en extérieur.\n\n**Caractéristiques**\n- Matière : laine\n- Dimensions : 150 × 200 cm ou 160 × 200 cm\n- Coloris : camel, gris armée ou vert olive",
  },
  "1646400792989011968": {
    name: "Plaid en microfibre doux et déperlant",
    short: "Jeté lavable en machine, anti-bouloches, en 3 tailles.",
    description: "Ce plaid en microfibre doux et chaud protège aussi le canapé grâce à sa surface déperlante. Il passe en machine sans perdre sa couleur.\n\n**Caractéristiques**\n- Matière : microfibre polyester, déperlante\n- Lavable en machine, anti-bouloches\n- Dimensions : 100 × 120, 125 × 150 ou 150 × 200 cm\n- Plusieurs motifs",
  },
  "1494176115441405952": {
    name: "Housse de coussin ethnique à pompons 30 × 60 cm",
    short: "Housse en coton ornée de pompons, pour un coussin rectangulaire.",
    description: "Cette housse en coton au style ethnique, ornée de pompons, réchauffe un canapé ou un fauteuil.\n\n**Caractéristiques**\n- Matière : coton\n- Dimensions : 30 × 60 cm\n- 3 modèles\n- Housse seule",
  },
  "58898707-B728-4026-9F78-4B25EC62F417": { reject: "contenu ambigu chez CJ (housse seule ou coussin garni)" },
  "908367BC-1179-417B-9957-5133008C3849": {
    name: "Housse de coussin tuftée style nordique 45 × 45 cm",
    short: "Housse en acrylique à relief tufté, en rose, jaune ou bleu.",
    description: "Le relief tufté de cette housse de coussin apporte de la texture au salon, à la chambre ou au bureau.\n\n**Caractéristiques**\n- Matière : acrylique\n- Dimensions : 45 × 45 cm\n- Coloris : rose, jaune ou bleu",
  },
  "0C007479-8555-43F3-BFFE-8DA71F47EFFB": {
    name: "Housse de coussin en velours à motif forêt 43 × 43 cm",
    short: "Housse en peluche rase imprimée, dos uni, finition à franges.",
    description: "Cette housse en peluche rase imprimée d'un motif forestier, avec un dos uni, habille joliment un coussin de 43 cm.\n\n**Caractéristiques**\n- Matière : peluche rase\n- Dimensions : 43 × 43 cm\n- Modèles : A ou B\n- Housse seule, sans garnissage",
  },
  "1405413643033645056": {
    name: "Chemin de table en coton style asiatique",
    short: "Chemin de table de 30 cm de large, en 180 ou 200 cm, 3 coloris.",
    description: "Ce chemin de table en coton au style asiatique habille une table à manger, une table basse ou le pied d'un lit.\n\n**Caractéristiques**\n- Matière : coton\n- Dimensions : 30 × 180 cm ou 30 × 200 cm\n- Coloris : bleu, café ou orange",
  },
  "1405424348294156288": {
    name: "Chemin de table nordique en flanelle",
    short: "Chemin de table moderne de 30 cm de large, de 140 à 250 cm.",
    description: "Ce chemin de table en flanelle au style nordique épuré décore une table, une console ou un buffet.\n\n**Caractéristiques**\n- Matière : flanelle\n- Largeur : 30 cm\n- Longueurs : 140, 160, 180, 200, 210, 230 ou 250 cm\n- Plusieurs motifs",
  },
  "1492052081345957888": {
    name: "Chemin de table uni en lin",
    short: "Chemin de table déperlant, infroissable, en largeur 20 ou 40 cm.",
    description: "Ce chemin de table en lin uni résiste aux plis et aux taches d'eau, et se lave sans perdre sa couleur.\n\n**Caractéristiques**\n- Matière : lin, déperlant\n- Largeurs : 20 ou 40 cm\n- Longueurs : 180, 210, 250 ou 300 cm\n- Coloris : bleu marine, bleu…",
  },
  "2512080903091629500": {
    name: "Chemin de table noir et or à motifs géométriques",
    short: "Chemin de table vintage de 40 cm de large, en 180, 220 ou 260 cm.",
    description: "Ce chemin de table noir aux motifs floraux et géométriques dorés donne un air raffiné aux repas.\n\n**Caractéristiques**\n- Matière : polyester\n- Dimensions : 40 × 180, 40 × 220 ou 40 × 260 cm\n- Coloris : noir et or",
  },
  "1448218598974820352": {
    name: "Chemin de table zen en tissu",
    short: "Chemin de table de 32 cm de large, de 160 à 260 cm, 2 modèles.",
    description: "Ce chemin de table au style zen apporte une touche apaisante à la table ou au meuble télé.\n\n**Caractéristiques**\n- Matière : tissu\n- Largeur : 32 cm\n- Longueurs : 160, 180, 200, 220, 240 ou 260 cm\n- Modèles : A ou B",
  },

  // Sécurité du quotidien
  "1632318745316175872": { reject: RAYONNEMENT },
  "1601118708611690496": { reject: RAYONNEMENT },
  "2607160842031626100": {
    name: "Alarme personnelle rechargeable avec lampe",
    short: "Alarme de poche à déclencher en cas de danger, avec lampe et sifflet.",
    description: "Cette alarme de poche émet un son puissant pour attirer l'attention en cas de danger. Rechargeable, elle intègre une lampe et est livrée avec un sifflet.\n\n**Caractéristiques**\n- Batterie rechargeable 3,7 V, câble fourni\n- Lampe intégrée\n- Contenu : alarme, câble de charge, sifflet, boîte\n- Coloris : noir, blanc, bleu ou rose",
  },
  "1711225899561000960": { reject: "laser intégré de classe non précisée par CJ" },
  "2609220920591615700": {
    name: "Alarme personnelle avec détecteur d'ouverture de porte",
    short: "Alarme de poche pour attirer l'attention, livrée avec un détecteur sans fil pour porte.",
    description: "Compacte, cette alarme se glisse dans un sac ou s'accroche aux clés pour attirer l'attention en cas d'urgence. Elle est livrée avec un détecteur d'ouverture sans fil à poser sur une porte ou une fenêtre.\n\n**Caractéristiques**\n- Alarme personnelle portable\n- Détecteur d'ouverture de porte sans fil inclus",
  },
  "1704732391643811840": { reject: "répulsif à ultrasons pour chiens : bien-être animal" },
  "2611070959121620400": {
    name: "Alarme personnelle à goupille avec fonction anti-perte",
    short: "Alarme puissante qui se déclenche en tirant la dragonne, avec alerte SOS via iPhone.",
    description: "Il suffit de tirer la dragonne pour déclencher l'alarme. Connectée à un iPhone, elle sert aussi d'anti-perte et peut lancer une alerte SOS.\n\n**Caractéristiques**\n- Déclenchement par goupille\n- Fonctions anti-perte et SOS (iOS), portée 15 m\n- Matière : PC\n- Contenu : alarme, dragonne, boîte\n- Coloris : noir ou blanc",
  },
  "2019288621840850945": {
    name: "Alarme personnelle 120 dB avec lampe LED 130 lm",
    short: "Alarme de poche rose avec lampe puissante, pour les sorties et les urgences.",
    description: "Cette alarme compacte combine une sirène de 120 dB pour attirer l'attention et une lampe LED de 130 lumens pour éclairer votre chemin.\n\n**Caractéristiques**\n- Sirène : 120 dB\n- Lampe LED : 130 lm\n- Format de poche\n- Coloris : rose",
  },
  "2409270442001614600": {
    name: "Lampe porte-clés rechargeable avec avertisseur sonore",
    short: "Mini-lampe en aluminium orientable à 180°, batterie 1 100 mAh, lumière blanche et violette.",
    description: "Cette mini-lampe en aluminium s'accroche aux clés, pivote à 180° et intègre un avertisseur sonore. Sa batterie de 1 100 mAh offre une bonne autonomie.\n\n**Caractéristiques**\n- Matière : alliage d'aluminium\n- Lumière principale blanche et lumière violette\n- Tête orientable à 180°\n- Batterie : 1 100 mAh\n- Coloris : blanc fluorescent ou noir transparent, à l'unité ou par 2",
    category: "bricolage-lampes-torches",
  },
};
