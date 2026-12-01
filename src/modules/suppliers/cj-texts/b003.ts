import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour la boutique (au-delà de 120 €)";
const SECTEUR = "appareil sur secteur : conformité CE (basse tension) non attestée par CJ, à vérifier avant publication";

/** Lot 3 : couchages, décoration intérieure, cuisine. */
export const B003: Record<string, CjText> = {
  "B7965C0D-E485-4D4B-9F11-EB9FD634CD66": { name: "Couverture chauffante pour animal, 34 × 44 cm", hold: "appareil chauffant : caractéristiques électriques absentes chez CJ" },
  "59AA1F3B-02BF-4D9F-AF23-2C88508A9E3F": { reject: "tapis à impulsions électrostatiques pour éloigner les animaux : contraire au bien-être animal" },
  "2121143910411001857": {
    name: "Décoration murale lumineuse étoile de Bethléem",
    short: "Décoration murale lumineuse en acrylique sur le thème de la Nativité, 10 modèles.",
    description: "Cette décoration murale lumineuse en acrylique représente la Nativité sous l'étoile de Bethléem : une touche chaleureuse pour les fêtes de fin d'année.\n\n**Caractéristiques**\n- Matière : acrylique\n- Fabrication : semi-artisanale\n- Style : vintage\n- 10 modèles au choix",
  },
  "2611220348231602100": {
    name: "Set de 13 décorations murales en paille tressée",
    short: "Ensemble de 13 pièces en paille tressée pour composer un mur bohème.",
    description: "Composez une décoration murale naturelle et chaleureuse avec ce set de 13 pièces en paille tressée, à disposer selon vos envies au-dessus d'un canapé ou d'un lit.\n\n**Caractéristiques**\n- Matière : paille tressée\n- Contenu : 13 décorations murales",
  },
  "2606100213401618800": {
    name: "Suspension murale tissée à la main",
    short: "Décoration murale en paille tressée, 3 formats au choix.",
    description: "Tissée à la main, cette suspension murale apporte une touche bohème et naturelle à votre intérieur.\n\n**Caractéristiques**\n- Matière : paille tressée\n- Formats : 25 × 55 cm (café), 19 × 90 cm ou 30 × 80 cm",
  },
  "2606140210031621300": {
    name: "Décoration murale vintage en hêtre sculpté",
    short: "Pièce murale en hêtre sculpté et poli, en 2 tailles.",
    description: "Sculptée, poncée puis polie, cette décoration murale en bois de hêtre affiche un style vintage qui réchauffe un salon ou une entrée.\n\n**Caractéristiques**\n- Matière : bois de hêtre\n- Dimensions : 35 × 24,5 × 2,5 cm ou 50 × 35 × 3,5 cm\n- Finition : sculptée, poncée et polie",
  },
  "1532961297753714688": {
    name: "Tenture murale verticale 90 × 60 pouces",
    short: "Grande tenture imprimée en polyester, douce et légère, facile à accrocher.",
    description: "Cette grande tenture habille un mur en un instant. Son tissu doux et léger s'accroche et se décroche facilement.\n\n**Caractéristiques**\n- Matière : 100 % polyester\n- Impression : pleine largeur, recto\n- Dimensions : 90 × 60 pouces (environ 229 × 152 cm)",
  },
  "1547461802903220224": {
    name: "Tableau mural viking en bois, 4 pièces",
    short: "Décoration murale nordique en bois, set de 4 pièces de 30 × 30 cm, noir ou blanc.",
    description: "Ce set de 4 panneaux en bois aux motifs vikings donne un caractère nordique à votre décoration murale.\n\n**Caractéristiques**\n- Matière : bois\n- Dimensions : 30 × 30 × 0,5 cm par pièce\n- Coloris : noir ou blanc\n- Contenu : 4 pièces",
  },
  "1523870844781604864": { reject: PRIX },
  "2602070625421616800": { reject: PRIX },
  "2604010645261620100": {
    name: "Mur de fleurs artificielles pour décor de fête",
    short: "Panneau de fleurs artificielles en soie pour décor de mariage, vitrine ou boutique.",
    description: "Ce panneau de fleurs artificielles en soie crée un fond décoratif pour un mariage, une séance photo ou la vitrine d'un commerce.\n\n**Caractéristiques**\n- Matière : fleurs en soie\n- Modèles : roses et gypsophile d'automne, café-pâtisserie, rose dentelle, institut de beauté\n- Contenu : 1 panneau de fleurs",
  },
  "2604050734121621300": {
    name: "Vase de table en céramique",
    short: "Vase en céramique de style chinois contemporain, 2 modèles.",
    description: "Ce vase en céramique met en valeur un bouquet sur une table, un buffet ou une étagère.\n\n**Caractéristiques**\n- Matière : céramique\n- Style : chinois contemporain\n- 2 modèles au choix (A ou B)",
  },
  "2601260728231628401": { reject: PRIX },
  "2603271047581613000": { reject: PRIX },
  "2603051149391615600": { reject: PRIX },
  "2602190821461620500": {
    name: "Vase vintage en céramique à motif floral",
    short: "Vase ventru à col étroit, style français vintage, fleurs rouges ou bleues.",
    description: "Avec son col étroit et sa panse généreuse, ce vase en céramique au décor floral apporte une note vintage à votre intérieur.\n\n**Caractéristiques**\n- Matière : céramique\n- Style : vintage à la française\n- Motifs : fleurs rouges ou fleurs bleues",
  },
  "2604110920271625200": { reject: PRIX },
  "2411190246211618000": {
    name: "Ouvre-bouteille électrique automatique",
    short: "Ouvre-bouteille automatique en acier inoxydable, 5 coloris.",
    description: "Ouvrez vos bouteilles sans effort grâce à cet ouvre-bouteille électrique compact.\n\n**Caractéristiques**\n- Matière : acier inoxydable\n- Dimensions : 14,6 × 7,6 × 6,1 cm\n- Coloris : rouge, bleu, vert clair, violet foncé ou noir",
  },
  "1377921113425842176": {
    name: "Hachoir à légumes multifonction 1,1 L",
    short: "Hachoir manuel en ABS et inox pour légumes et ail, capacité 1,1 L.",
    description: "Hachez oignons, ail et légumes en quelques secondes, sans couteau et sans larmes.\n\n**Caractéristiques**\n- Matière : ABS et acier inoxydable\n- Capacité : 1 100 ml\n- Dimensions : 13,5 × 14 cm\n- Coloris : bleu",
  },
  "1572161186970480640": {
    name: "Hachoir électrique 2 L à bol en verre, 300 W",
    short: "Hachoir-mixeur 300 W, bol en verre épais de 2 L, 2 vitesses.",
    description: "Ce hachoir électrique prépare hachis, purées et sauces grâce à ses 4 lames et à ses deux vitesses.\n\n**Caractéristiques**\n- Puissance : 300 W, 220 V, 50 Hz\n- Bol en verre épais de 2 L, 4 lames\n- 2 vitesses\n- Dimensions : 219 × 175 × 272 mm\n- Prise européenne",
    hold: SECTEUR,
  },
  "1380066771284922368": {
    name: "Hachoir à herbes manuel en acier inoxydable",
    short: "Moulin à herbes à manivelle pour persil, basilic et aromates.",
    description: "Tournez la manivelle pour ciseler finement persil, basilic ou ciboulette directement au-dessus de vos plats : les herbes libèrent tout leur arôme.\n\n**Caractéristiques**\n- Matière : acier inoxydable\n- Fonctionnement manuel",
  },
};
