import type { CjText } from "./index";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});
const LASER = "**Conseil d'utilisation** : ne dirigez jamais le faisceau laser vers les yeux d'une personne ou d'un animal.";

const DOUBLON = "doublon fonctionnel d'un produit déjà retenu";
const MARQUE = "accessoire dédié à une marque tierce ou marque citée dans le titre";
const INSUFFISANT = "informations CJ insuffisantes ou incohérentes pour rédiger une fiche fiable";
const PRIX = "prix très au-dessus du marché pour ce type de produit";
const HORS = "hors sujet pour la boutique ou la sous-catégorie";
const BATTERIE = "booster de démarrage ou chargeur de batterie : appareil à forte puissance ou sur secteur, conformité non attestée";

/** Lot 24 : gamelles, toilettage, parapluies, rangement, lampes, mesure (données CJ relues le 02/12/2026). */
export const B024: Record<string, CjText> = {
  // Alimentation
  "2611080320231639500": t("Gamelle surélevée inclinable en inox", "Gamelle à hauteur et angle réglables pour chien ou chat.", "Cette gamelle surélevée se règle en hauteur et en inclinaison pour que votre animal mange dans une posture plus confortable, sans se pencher.", ["Matière : acier inoxydable anodisé", "Hauteur et angle réglables", "Coloris : beige ou gris clair", "Poids : environ 450 g"]),
  "2607101001511622800": { reject: PRIX },
  "2118970804439597057": t("Double gamelle surélevée transparente", "Support incliné à deux bols pour chat et petit chien.", "Ce support surélevé réunit eau et nourriture sur deux bols inclinés, avec un rebord qui limite les projections autour de la gamelle.", ["Pour chats et petits chiens", "Deux bols, support surélevé", "Coloris : transparent, noir ou blanc", "Poids : environ 500 g"]),
  "2511100536131609700": t("Disque de léchage anti-glouton en silicone", "Tapis de léchage rond de 15 cm pour ralentir les repas.", "Ce disque en silicone aux motifs en spirale ralentit la prise alimentaire et occupe votre chien avec une pâtée, un yaourt ou des friandises.", ["Matière : silicone", "Diamètre : 15 cm", "Coloris : bleu clair, rose ou turquoise", "Poids : environ 180 g"]),
  "1372520026904596480": t("Tapis de léchage double face pour chien", "Plaque texturée en 3D pour ralentir et occuper pendant le repas.", "Ce tapis de léchage texturé retient la nourriture dans ses reliefs : votre chien mange plus lentement et reste occupé plus longtemps.", ["Surface texturée en 3D, double face", "Usage : pâtée, friandises, purées", "Coloris : vert, violet ou rouge", "Poids : environ 250 g"]),
  "1721808426021834752": { reject: DOUBLON },
  // Toilettage
  "2512310635461615300": t("Brosse de douche pour chien", "Pommeau-brosse qui mouille et masse le pelage pendant le bain.", "Cette brosse se branche sur la douche : l'eau passe à travers les picots pour mouiller le pelage jusqu'à la peau tout en massant votre chien.", ["Matière : plastique ABS", "Usage : bain des chiens", "Coloris : vert et blanc, bleu et blanc, bleu et gris, bleu foncé, blanc et gris", "Poids : environ 900 g (avec accessoires)"]),
  "2512060736111609300": t("Brosse de bain moussante en silicone", "Brosse ronde à réservoir de shampoing pour chien et chat.", "Cette brosse en silicone répartit le shampoing et masse le pelage pendant le bain, pour un lavage plus rapide et plus doux.", ["Matière : silicone", "Forme : ronde", "Coloris : gris ou bleu", "Poids : environ 70 g"]),
  "2118964796487684098": { reject: DOUBLON },
  "4BD4D5BB-BDDC-417C-BBD5-FC63EB8D383D": { reject: DOUBLON },
  "2106957511862042625": t("Peignoir de séchage pour chien en microfibre", "Manteau absorbant à enfiler après le bain ou la baignade, du XS au XL.", "Ce peignoir en microfibre épaisse absorbe l'eau rapidement après le bain, la baignade ou une promenade sous la pluie, et s'ajuste au corps de votre chien.", ["Matière : microfibre très absorbante", "Fermetures réglables", "Tailles : XS à XL", "Coloris : vert ou gris"], "animaux-toilettage-et-entretien"),
  // Rangement et mobilier
  "1381439457114329088": { reject: MARQUE },
  "1440916495558381568": t("Butoir de porte en alliage de zinc", "Butée de porte à visser, 6 finitions métal.", "Ce butoir en alliage de zinc protège vos murs et vos meubles des chocs de porte, avec une finition métal soignée.", ["Matière : alliage de zinc", "Diamètre de la base : 62 mm", "Jeu sous porte compatible : 0 à 25 mm", "Fixation par vis fournies", "Finitions : noir brossé, bronze jaune, bronze vert, or, noir ou nickel"]),
  "1387351450421694464": { reject: DOUBLON },
  "1386914931118575616": { reject: MARQUE },
  "1821444607314907136": { reject: INSUFFISANT },
  "1498906077759148032": t("Présentoir de bureau en bois avec crochets", "Rangement en bois pour cosmétiques, bijoux et petits objets.", "Ce petit présentoir en bois garde à portée de main cosmétiques, bijoux et petits objets sur un bureau, une commode ou une coiffeuse.", ["Matière : bois", "Finitions : frêne carbonisé ou noyer", "Usage : cosmétiques, petits objets"]),
  "1392378065627254784": t("Porte-manteau mural en bois massif", "Patère à 4 ou 6 crochets, fixation sans perçage, avec ou sans étagère.", "Ce porte-manteau en bois massif accueille manteaux, sacs ou serviettes dans l'entrée ou la salle de bain, avec une étagère en option.", ["Matière : bois massif (chêne rouge, noyer noir ou hêtre)", "4 ou 6 crochets, avec ou sans étagère", "Fixation sans perçage"]),
  "B21E9326-DC5D-4D51-8555-E5C8CC09B6C4": { reject: PRIX },
  // Jardin (résultats hors sujet)
  "2604200518381615300": { reject: INSUFFISANT },
  "082C6F3F-0AEE-4069-A2D1-C9440312FB76": { reject: BATTERIE },
  "1776781120349147136": { reject: BATTERIE },
  "BBF12A33-F47F-45DD-983C-6634BA665FD2": { reject: BATTERIE },
  "A96B39B9-3479-4C02-AE16-8062985A5EDE": { reject: "émetteur radio FM et Bluetooth : conformité CE (directive RED) non attestée" },
  "2611100653211605600": { reject: BATTERIE },
  // Audio : étuis dédiés à une marque
  "2605160530211637500": { reject: MARQUE },
  "2509290402541612500": { reject: MARQUE },
  "2605040601551602900": { reject: MARQUE },
  "1632570780217257984": { reject: MARQUE },
  "1739150035574599680": { reject: MARQUE },
  "2603040632411613500": { reject: MARQUE },
  // Cheveux et linge
  "2607200746321634700": t("Drap de plage en lin 70 × 140 cm", "Serviette légère en lin à bords finis, 4 coloris.", "Ce drap de plage en lin sèche vite et se range sans encombrer : idéal pour la plage, la piscine ou la salle de bain.", ["Matière : lin", "Dimensions : 70 × 140 cm", "Bords finis", "Coloris : lin naturel, blanc, vert mousse ou gris clair"], "maison-linge-de-maison"),
  "1607339133930844160": { reject: INSUFFISANT },
  "1443050907087540224": { reject: INSUFFISANT },
  "1747878666681454592": { reject: HORS },
  "2608020301261607500": t("Taie d'oreiller en soie de mûrier 48 × 74 cm", "Taie douce qui limite les frottements sur les cheveux pendant la nuit.", "Cette taie en soie de mûrier offre un contact doux et lisse qui limite les frottements des cheveux pendant le sommeil.", ["Matière : soie de mûrier", "Dimensions : 48 × 74 cm", "Coloris : rose violet, gris clair ou champagne"]),
  // Bien-être
  "1868955063264628736": t("Rouleau de massage pour les pieds", "Rouleau texturé pour masser la voûte plantaire, les mains ou les mollets.", "Ce rouleau texturé se fait rouler sous le pied pour un massage de la voûte plantaire, et s'utilise aussi sur les mains ou les mollets.", ["Matière : TPR", "Usage : pieds, mains, jambes", "Coloris : gris, rose, vert ou violet", "Poids : environ 220 g"]),
  "E07B0185-E33E-4157-861C-84C5476B93F0": { reject: DOUBLON },
  "3AC4C833-968E-4DCC-A46A-602934D64D61": { reject: "allégations cosmétiques (anti-rides, raffermissement) et nature de la pierre non vérifiable" },
  "7E645E28-87A1-4F29-9D16-4D112FC53E9E": { reject: INSUFFISANT },
  "B86CBAF0-1F9E-4441-A689-B0649FA40451": { reject: "appareil de beauté à allégations liftantes" },
  // Parapluies
  "1368814470482235392": t("Ombrelle-parapluie compacte anti-UV", "Petit parapluie pliant qui protège du soleil comme de la pluie.", "Ce parapluie compact à revêtement anti-UV protège du soleil l'été et de la pluie le reste de l'année, et se glisse dans un sac.", ["Revêtement anti-UV", "Pliant et compact", "Coloris : beige, rose, violet ou bleu", "Poids : environ 300 g"]),
  "2512090953311631600": t("Parapluie compact motif panda", "Ombrelle-parapluie en version automatique, manuelle ou format poche.", "Ce parapluie au motif panda existe en ouverture automatique d'une touche, en ouverture manuelle ou en format poche plié en cinq.", ["Toile : polyester", "Versions : automatique, manuelle ou compacte 5 plis", "Protection soleil et pluie"]),
  "1569287720416063488": t("Mini parapluie de poche ultra-compact", "Petit parapluie 6 baleines en fibre, kaki, jaune ou vert.", "Ce mini parapluie se plie en un format de poche pour vous accompagner partout, du sac à main à la boîte à gants.", ["Baleines : 6, en fibre", "Mât : alliage", "Poignée : plastique", "Coloris : kaki, jaune ou vert", "Poids : environ 180 g"]),
  "2505160302271607700": t("Parapluie pliant ultra-léger 111 g", "Parapluie trois plis anti-UV à baleines en alliage, 7 coloris.", "Avec seulement 111 g, ce parapluie trois plis se fait oublier dans un sac et protège de la pluie comme du soleil.", ["Poids : 111 g", "Pliage : 3 plis", "Baleines : alliage", "Coloris : noir, kaki, vert clair, rose, crème, bleu marine ou vert foncé"]),
  "1423468347210731520": t("Parapluie capsule de poche anti-UV", "Parapluie miniature en toile 210T, uni ou imprimé.", "Ce parapluie miniature se range dans son étui comme une capsule et tient dans une poche, pour ne jamais être pris au dépourvu.", ["Toile : 210T revêtue titane (anti-UV)", "Baleines : fibre", "Coloris unis ou imprimés", "Poids : environ 150 g"]),
  "1406855736700571648": t("Pare-soleil parapluie pour pare-brise", "Parapluie pliant à déployer derrière le pare-brise, taille S ou L.", "Ce pare-soleil s'ouvre comme un parapluie derrière le pare-brise pour garder l'habitacle plus frais, puis se replie dans la portière.", ["Ouverture et rangement en quelques secondes", "Tailles : S ou L", "Coloris : vert ou noir"], "quotidien-accessoires-auto"),
  // Mesure
  "0E94A308-8CE9-4FAF-8B82-39FFF20AA837": { reject: DOUBLON },
  "2506140620251603000": { reject: PRIX },
  "EF868AB1-9351-4CA0-896A-78A5B948353B": { reject: MARQUE },
  "5F896004-66C5-4591-A1E4-F67EB66927F4": (() => {
    const b = t("Télémètre laser 40 à 100 m", "Mesure distances, surfaces et volumes au millimètre près.", "Ce télémètre laser mesure en un clic distances, surfaces et volumes pour vos travaux, déménagements ou aménagements.", ["Portée : 40, 60, 80 ou 100 m selon le modèle", "Précision : ± 2 mm", "Calcul de surface et de volume", "Dimensions : 108 × 36 × 23 mm", "Alimentation : piles 3 V"]);
    return { ...b, description: `${b.description}\n\n${LASER}` };
  })(),
  "2501290159141622900": { reject: HORS },
  "1590927729707462656": { reject: DOUBLON },
  // Lampes
  "1407681356015734784": { reject: PRIX },
  "2610210647001623000": { reject: "lampe dite tactique" },
  "1553304515498225664": t("Mini lampe porte-clés rechargeable en aluminium", "Petite lampe LED légère, rechargeable par USB.", "Cette mini lampe en aluminium anodisé s'accroche à vos clés et éclaire une serrure, un sac ou un chemin à tout moment.", ["Matière : aluminium anodisé", "LED haute efficacité", "Rechargeable par USB", "Poids : environ 30 g"]),
  "2606030527061621600": { reject: "présentée comme accessoire d'autodéfense" },
  "1568539745469345792": t("Lampe porte-clés multifonction rechargeable", "Mini lampe 500 mAh, version noire ou fluorescente.", "Cette mini lampe se recharge par USB et tient dans la main : pratique pour la voiture, le sac ou les coupures de courant.", ["Batterie : 500 mAh, recharge en 2 h 30", "Autonomie : 2 à 76 h selon le mode", "Dimensions : 15 × 31 × 56 mm", "Coloris : noir ou fluorescent"]),
};
