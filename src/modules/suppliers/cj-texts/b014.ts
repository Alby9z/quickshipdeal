import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes pour rédiger une fiche fiable";
const MONTRE = "montre connectée : appareil radio (directive RED) et fonctions santé non attestées, informations CJ insuffisantes";
const RED = "appareil radio Bluetooth : conformité CE (directive RED) à vérifier avant publication";
const SECTEUR = "alimentation secteur (conformité basse tension non attestée) et doublon de niveaux laser déjà retenus";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});
const LASER = "**Conseil d'utilisation** : ne dirigez jamais le faisceau laser vers les yeux d'une personne ou d'un animal.";
const laser = (name: string, short: string, intro: string, specs: string[]): CjText => {
  const base = t(name, short, intro, specs);
  return { ...base, description: `${base.description}\n\n${LASER}` };
};
const enceinte = (name: string, short: string, intro: string, specs: string[]): CjText => ({ ...t(name, short, intro, specs), hold: RED });

/** Lot 14 : chats, objets connectés, audio, bonnets, papeterie, niveaux laser (données CJ relues le 01/12/2026). */
export const B014: Record<string, CjText> = {
  // Chats
  "1B325490-AE63-4ED6-AB37-00705B17B19D": { reject: INFO },
  "2407180956191607200": { reject: INFO },
  "2507100944341618400": t("Jouet rotatif automatique à plume pour chat", "Perche tournante en ABS qui fait virevolter une plume pour occuper votre chat.", "Ce jouet anime automatiquement une plume en rotation : votre chat la guette, la poursuit et bondit pour l'attraper, même lorsque vous n'êtes pas disponible pour jouer.", ["Matière : plastique ABS", "Coloris : rose", "Contenu : 1 jouet"]),
  "1DD79276-8EDA-4F96-8687-82D17E5ECE08": t("Jouet électrique interactif pour chat", "Jouet compact à piles qui stimule l'instinct de chasse, en 3 coloris.", "Ce petit jouet électrique attire l'attention de votre chat et l'invite à jouer seul à la maison.", ["Dimensions : 7 × 7 × 15 cm", "Matière : ABS", "Alimentation : piles AAA (non fournies)", "Non étanche : ne pas laver à l'eau", "Coloris : rose, bleu ou blanc"]),
  "9BA38048-DCFE-4BA8-AB1B-442942E3DE6A": t("Canne à chat avec têtes de rechange", "Canne flexible à manche en bois et têtes en fourrure interchangeables.", "Agitez cette canne souple pour faire bondir et courir votre chat. Les têtes se remplacent facilement pour renouveler le jeu.", ["Manche : bois, tige très flexible", "Têtes : fourrure, noir et blanc", "Modèle A : canne avec tête ; modèle B : 8 têtes de rechange"]),
  "2406260557291603700": t("Plateau tournant électrique pour chat, rechargeable", "Jeu de cache-cache rotatif avec plumes, version rechargeable, en 3 coloris.", "Une plume apparaît et disparaît sous le tissu du plateau tournant : votre chat tente de l'attraper, ce qui l'occupe et le fait bouger.", ["Version rechargeable", "Plateau en tissu, plumes interchangeables", "Coloris : bleu clair, rose ou vert"]),
  "B13D5700-0E5C-46D3-AFB6-AA9DF05BC930": t("Balle roulante automatique pour chat", "Balle qui roule seule pour déclencher le jeu, rechargeable en USB ou à piles.", "Cette balle se déplace toute seule et change de direction au contact des obstacles : votre chat la poursuit et se dépense à l'intérieur.", ["Recharge USB (environ 1 h 30) ou version à piles selon le modèle", "Voyant rouge pendant la charge", "Coloris : bleu, rose, vert, orange ou violet"]),
  "1847483973954850816": { reject: INFO },
  "2118954176107982849": { reject: PRIX },
  "2118952208949493761": { reject: INFO },

  // Objets connectés
  "BF76AEC9-F4A7-4D2D-BC89-46F1CB8EC7C6": { reject: MONTRE },
  "1398538928100872192": { reject: MONTRE },
  "1408368325116956672": { reject: MONTRE },
  "2610290650521601600": { reject: MONTRE },
  "568886F0-2418-4385-963F-95D789F87652": { reject: MONTRE },
  "8548FF1D-5905-4EEB-8EC2-D34EBD6DDB76": { reject: MONTRE },
  "1716712650060603392": { reject: MONTRE },
  "2077F8E7-505F-4DF1-B312-FA4842D51693": { reject: MONTRE },
  "1737351943783190528": { reject: MONTRE },
  "1433638350887194624": { reject: MONTRE },

  // Audio : enceintes Bluetooth gardées en brouillon (RED), les autres écartées
  "2601280231151620600": { reject: PRIX },
  "01DA426C-A529-467B-AA60-BEFEEE59018E": { reject: INFO },
  "998DBC4C-D486-4D83-9769-9BBB9B3949E3": enceinte("Enceinte Bluetooth étanche 30 W", "Enceinte portable 30 W avec batterie 3000 mAh, en rouge ou noir.", "Cette enceinte robuste diffuse votre musique en extérieur comme à la maison, sans fil.", ["Puissance de sortie : 30 W", "Batterie : 3000 mAh, recharge USB", "Réponse en fréquence : 100 Hz – 20 kHz", "Poids : environ 1,2 kg", "Coloris : rouge ou noir"]),
  "6E11CEA8-694E-4152-9D45-2C19C86BB22C": enceinte("Enceinte Bluetooth cylindrique 2 × 5 W", "Enceinte sans fil de 19 cm, 2 haut-parleurs de 52 mm, en 4 coloris.", "Cette enceinte cylindrique se glisse dans un sac pour emporter votre musique partout.", ["Modèle : TG182", "Dimensions : 190 × 70,4 × 70,4 mm", "Poids : 548 g", "Puissance : 2 × 5 W", "Coloris : vert, noir, rouge ou bleu"]),
  "E814AA6E-877E-4900-AD72-7A2530483137": { reject: INFO },
  "1408327330182598656": { reject: PRIX },
  "5EEC7AB0-9B63-4390-84B9-99847BE6329F": enceinte("Mini enceinte Bluetooth portable 2 × 3 W", "Enceinte légère de 230 g avec batterie 1200 mAh, en 6 décors.", "Compacte et légère, cette enceinte accompagne vos sorties et vos pauses musicales.", ["Puissance : 2 × 3 W", "Batterie : 1200 mAh, recharge USB", "Réponse en fréquence : 100 Hz – 20 kHz", "Poids : 230 g", "Décors : bleu, camouflage, graffiti, noir, rouge ou hip-hop"]),
  "9C72D61C-3BB9-4935-85C4-30B793249303": { reject: INFO },
  "1403289834033909760": enceinte("Mini enceinte Bluetooth étanche pour salle de bain", "Enceinte résistante à l'eau et à la poussière, avec ou sans radio.", "Cette petite enceinte vous accompagne sous la douche ou au jardin, et permet de prendre des appels en mains libres.", ["Résistante à l'eau et à la poussière", "Fonction appel, annonces vocales", "Batterie : 650 mAh, recharge USB", "Avec ou sans radio selon la variante", "Coloris : rouge, doré, orange ou bleu"]),
  "6462C0B3-2156-4651-B9F3-FBBEAFC28FE1": { reject: DOUBLON },
  "2409230727071626400": { reject: INFO },

  // Bonnets
  "2611180403201618800": t("Bonnet en maille douce pour femme", "Bonnet chaud et respirant, taille unique, en 10 coloris.", "Ce bonnet en maille se porte au quotidien tout l'hiver : doux au toucher, il garde la chaleur sans tenir trop chaud.", ["Matière annoncée par le fournisseur : laine d'alpaga", "Taille unique", "Coloris : blanc, crème, avoine, café, gris moyen, gris foncé, noir, bleu Klein, vert algue ou vert anglais"]),
  "1734042068797886464": t("Bonnet en maille sans revers", "Bonnet en maille de coton, forme ronde, en noir ou blanc.", "Un bonnet sobre à la forme arrondie, facile à associer à toutes les tenues d'hiver.", ["Matière : coton", "Forme : ronde, sans bord", "Coloris : noir ou blanc"]),
  "1551824165471268864": t("Bonnet chaud en maille à motif géométrique", "Bonnet en mélange de laine de lapin, tour de tête 56 à 58 cm, en 7 coloris.", "Ce bonnet en maille crêpe à motif géométrique apporte chaleur et douceur pendant les journées froides.", ["Matière : mélange de laine de lapin", "Tour de tête : 56 à 58 cm", "Coloris : café clair, gris, beige, rose foncé, violet, bordeaux ou noir"]),

  // Bureau et papeterie
  "1596054813312299008": t("Carnet vintage en cuir de vache", "Carnet à couverture en cuir pleine fleur et papier kraft vierge, en A5, A6 ou A7.", "Ce carnet au look rétro accueille notes, croquis et idées. Sa couverture en cuir se patine avec le temps.", ["Couverture : cuir de vache pleine fleur", "Papier : kraft vierge 120 g", "Formats : A5, A6 ou A7", "Finitions : cuir marron vieilli ou marron gravé"]),
  "1578313307478568960": { reject: PRIX },
  "2610290943511617400": t("Carnet de voyage rechargeable en cuir", "Carnet fait main en cuir pleine fleur, 18 × 13 cm, recharges possibles.", "Ce carnet de voyage en cuir se remplit au fil des pages : écriture, dessin ou journal. Son intérieur se remplace quand il est terminé.", ["Couverture : cuir de vache pleine fleur, fabrication artisanale", "Format : 180 × 130 mm", "Intérieur rechargeable", "Coloris : marron ou café"]),
  "1766002137424736256": t("Cahier à spirale à couverture transparente", "Cahier à anneaux en petit (C6) ou grand (A5) format, en 6 coloris.", "Ce cahier à spirale à couverture translucide se glisse dans un sac et garde vos notes bien protégées.", ["Formats : petit C6 ou grand A5", "Reliure : spirale, feuillets mobiles", "Coloris : caramel, camel, vert, blanc, jaune ou rose"]),
  "2605090253191633100": t("Calendrier perpétuel décoratif « L'arbre du temps »", "Calendrier de bureau perpétuel décoratif, en coffret cadeau ou version boîte à musique.", "Ce calendrier perpétuel se règle chaque jour à la main et décore un bureau ou une étagère.", ["Calendrier perpétuel à régler manuellement", "Versions : simple, coffret cadeau, boîte à musique ou boîte à musique en coffret"]),
  "D9D6ECDD-60C3-4991-BA2F-CDA4AF43F6BB": { reject: PRIX },
  "2604130450251605400": t("Pot à crayons en pierre reconstituée", "Organiseur de bureau à alvéoles en grès, en 3 finitions.", "Ce pot à crayons au look minéral range stylos et petites fournitures tout en décorant le bureau.", ["Matière : grès reconstitué", "Finitions : noir charbon de bambou, jaune crème ou blanc soie dorée"]),
  "1504332934961180672": { reject: PRIX },
  "9E20819F-F57D-4216-A7BE-0B9448674D74": { reject: "trousse à maquillage hors sujet pour le bureau" },
  "2604090049341626700": t("Pot à crayons en bois massif", "Organiseur de bureau en bois, double compartiment ou modèle D.", "Ce pot à crayons en bois massif garde stylos, ciseaux et règles à portée de main.", ["Matière : bois massif", "Dimensions : 100 × 200 × 100 mm (double) ou 190 × 109 × 100 mm (modèle D)"]),

  // Mesure et précision
  "2410180201181618200": { reject: SECTEUR },
  "2410180207161614700": { reject: SECTEUR },
  "2410180211051619200": { reject: SECTEUR },
  "E5DD5AD7-5572-4099-A71C-6539CCC6C0A7": laser("Niveau laser croix à mise à niveau automatique", "Niveau laser compact à faisceau vert ou rouge, à piles.", "Ce niveau laser se met de niveau tout seul et projette des lignes horizontale et verticale pour poser cadres, étagères et carrelage.", ["Modèles : T01 / T02", "Précision : 2 mm", "Alimentation : 4 piles 1,5 V", "Dimensions : 9 × 8,5 × 5,5 cm", "Faisceau : vert ou rouge"]),
  "F002F13E-8696-4FED-9F71-3A1625CEB8E0": laser("Niveau laser rechargeable, portée 30 m", "Niveau laser précis à ±0,2 mm/m, sur batterie rechargeable.", "Ce niveau laser rechargeable trace des lignes nettes jusqu'à 30 m pour vos travaux d'aménagement.", ["Précision : ±0,2 mm/m", "Portée : 30 m", "Alimentation : batterie rechargeable", "Température d'utilisation : -10 à +40 °C"]),
  "354B107A-DDA7-44F9-A8C8-0554B169E712": { reject: "description CJ incohérente avec le produit" },
  "1744989364112863232": { reject: DOUBLON },
  "1367386934070087680": laser("Niveau laser 4 en 1 rotatif à 360°", "Mini niveau laser : point, ligne, verticale et croix, portée 5 m.", "Ce petit niveau laser rotatif projette un point, une ligne ou une croix pour aligner rapidement vos accroches murales.", ["Matière : plastique", "Dimensions : environ 75 × 30 × 60 mm", "Modes : point, ligne, verticale, croix", "Portée : 5 m"]),
  "1648579328852103168": { reject: INFO },
  "2013138141508689922": { reject: INFO },
  "1590942915751325696": { reject: PRIX },
};
