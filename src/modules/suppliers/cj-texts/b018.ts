import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes pour rédiger une fiche fiable";
const MARQUE = "accessoire dédié à une marque tierce";
const RADIO = "appareil radio (Wi-Fi ou Bluetooth) : conformité CE (directive RED) non attestée";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});
const GOURDE = "Cette bouteille isotherme à double paroi garde vos boissons chaudes ou fraîches pendant des heures, au bureau, en voiture ou en balade.";
const BONNET = "Ce bonnet en maille vous tient chaud tout l'hiver et s'associe facilement à vos tenues du quotidien.";
const RFID = "Ce portefeuille en cuir de vache réunit cartes, billets et monnaie. Sa doublure anti-RFID (selon le fournisseur) limite la lecture sans contact de vos cartes à votre insu.";

/** Lot 18 : alimentation animaux, fitness, supports téléphone, audio, bonnets, voyage, gourdes, ponchos, portefeuilles (données CJ relues le 01/12/2026). */
export const B018: Record<string, CjText> = {
  // Alimentation animaux
  "1866031407341391872": t("Distributeur gravitaire eau et croquettes", "Gamelle double à réservoirs pour eau et croquettes, en bleu, rose ou gris.", "Ce distributeur gravitaire remplit automatiquement la gamelle d'eau et celle de croquettes à mesure que votre animal mange et boit, sans pile ni électricité.", ["Fonctionnement par gravité, sans électricité", "Deux compartiments : eau et croquettes", "Coloris : bleu, rose ou gris"]),
  "487DDF29-433B-4590-8B17-B2E67B8DA075": { reject: INFO },
  "2508030737171611300": { reject: RADIO },
  "1737709098700906496": { reject: RADIO },
  "2093230369205641218": { reject: INFO },
  "1746393521575170048": { reject: PRIX },
  "2094668443300589570": { reject: INFO },

  // Fitness
  "1369132425816444928": t("Bande élastique de résistance 2 m", "Bande longue en latex et polyester, 3 niveaux de résistance.", "Cette bande élastique longue accompagne vos séances de renforcement, d'étirement et de yoga à la maison.", ["Matières : polyester et latex", "Dimensions : 200 × 3,3 cm", "Résistances : gris 24 lb, rose 32 lb, noir 49 lb"]),
  "1441229058070417408": { reject: PRIX },
  "1382530044374683648": { reject: "produit d'une marque tierce" },
  "1672985341524979712": t("Rouleau de massage télescopique en mousse", "Rouleau de récupération réglable en longueur, en 5 coloris.", "Ce rouleau en mousse se règle en longueur pour masser dos, jambes et bras après l'effort, puis se raccourcit pour le rangement.", ["Longueur réglable (télescopique)", "Usage : récupération, étirements, yoga", "Coloris : rouge, noir, rose, bleu ou jaune"]),
  "1624969969152831488": { reject: "équipement de protection (EPI) d'une marque tierce" },
  "1414788069260922880": t("Rouleau de massage à pince pour mollets", "Masseur à ressort réglable qui enserre le mollet, en 3 coloris.", "Ce rouleau à pince enserre le mollet ou l'avant-bras : son ressort réglable permet de choisir la pression pour détendre les muscles après le sport.", ["Ressort à pression réglable", "Rouleaux en relief", "Coloris : bleu, rose ou noir"]),
  "1414820444665679872": { reject: PRIX },

  // Supports téléphone
  "2407200248191605700": { reject: INFO },
  "2108209261924380673": { reject: MARQUE },
  "2501140539421621100": t("Support de téléphone magnétique à ventouse", "Support pliable et orientable à ventouse sous vide, en 4 coloris.", "Ce support magnétique se fixe sur une surface lisse grâce à sa ventouse sous vide et maintient votre téléphone à bonne hauteur, en voiture comme au bureau.", ["Fixation : ventouse sous vide, antidérapante", "Pliable et orientable", "Coloris : noir élégant, violet, blanc glacier ou noir"]),
  "1899730546574462977": { reject: DOUBLON },
  "1587815807701635072": t("Support de téléphone magnétique pour grille d'aération", "Aimant de voiture rotatif à 360°, avec plaque métallique de 35 mm.", "Ce support se clipse sur la grille d'aération et retient votre téléphone par aimant, sans coque spéciale grâce à la plaque métallique fournie.", ["Rotation à 360°", "Plaque métallique ronde de 35 mm fournie", "Lot de 1 ou 2 supports", "Coloris : noir"]),
  "2408180739011625700": { reject: "description CJ incohérente avec le produit" },

  // Audio
  "2601220353391634100": t("Étui de rangement pour écouteurs", "Pochette rigide en EVA de 17 × 12 × 6 cm pour écouteurs et câbles.", "Cet étui protège vos écouteurs, casques à conduction osseuse et câbles dans le sac ou la valise.", ["Dimensions : 17 × 12 × 6 cm", "Matières : tissu, EVA, maille", "Coloris : gris"]),
  "2408010700111611100": { reject: MARQUE },
  "2602061303141632300": { reject: MARQUE },
  "2411280139161602500": { reject: MARQUE },
  "1719580243725393920": { reject: INFO },
  "1537741252781944832": { reject: MARQUE },
  "1651470783958491136": { reject: MARQUE },

  // Bonnets et écharpes
  "1537676804851511296": t("Bonnet rayé à revers en coton", "Bonnet colorblock tour de tête 54 à 60 cm, bleu, vert et rose.", BONNET, ["Matière : coton", "Tour de tête : 54 à 60 cm", "Motif : rayures colorées bleu, vert et rose"]),
  "2609300545501638000": t("Bonnet chaud en maille mixte", "Bonnet doux taille unique, en 6 coloris.", BONNET, ["Matière annoncée par le fournisseur : cachemire", "Mixte, taille unique", "Coloris : noir, vert velours, gris anthracite, rouge violacé, gris moyen ou violet"]),
  "2512280355041621300": t("Bonnet tricoté main brodé de plantes grasses", "Bonnet noir pointu peint et brodé à la main, tour de tête 55 à 60 cm.", BONNET, ["Tricoté main, peint et brodé", "Tour de tête : 55 à 60 cm", "Forme : pointue", "Coloris : noir"]),
  "1568508142718300160": t("Bonnet en laine style hip-hop", "Bonnet homme en maille de laine, taille unique, kaki ou bleu marine.", BONNET, ["Matière : laine", "Forme : ronde", "Taille unique", "Coloris : kaki ou bleu marine"]),
  "2611130141521615700": t("Bonnet de snowboard en maille", "Bonnet uni brodé pour l'hiver et les sports de neige, en 6 coloris.", BONNET, ["Matière : polyester", "Broderie machine", "Coloris : bleu vif, gris fumé, fauve clair, blanc cassé, bleu rosé ou rouge vif"]),
  "2406110755381611400": t("Écharpe en laine à carreaux réversible", "Écharpe homme double face de 180 × 30 cm, en 10 coloris.", "Cette écharpe en laine réversible apporte chaleur et élégance à vos tenues d'hiver.", ["Matière : laine", "Dimensions : 180 × 30 cm", "Double face", "Coloris : gris, noir et gris, gris moyen, gris foncé, bleu marine, bordeaux…"]),
  "A58BF91E-4D7B-4E48-8F80-5680B8D026D9": t("Grand foulard imprimé effet satin", "Foulard-châle de 180 × 90 cm, en 4 coloris.", "Ce grand foulard fluide se porte en écharpe ou en châle pour habiller une tenue.", ["Matière : polyester effet satin", "Dimensions : 180 × 90 cm", "Lavage à la main à 30 °C maximum", "Coloris : violet orchidée, kaki, rose ou vert"]),
  "2096128758833573889": t("Châle-poncho réversible effet cachemire", "Poncho épais double face de 130 × 150 cm, en 5 coloris.", "Ce châle-poncho réversible enveloppe les épaules de chaleur pendant l'automne et l'hiver.", ["Matière : imitation cachemire", "Dimensions : 130 × 150 cm", "Double face", "Coloris : noir et gris, noir et blanc, noir et écru, noir et rouge ou noir et bleu"], "mode-chapeaux-echarpes-et-gants"),

  // Voyage
  "280BD9B0-0FC4-4DD2-B356-55854C5F08CB": t("Oreiller de voyage gonflable", "Coussin en TPU de 42 × 29 cm, plié 10 × 6 cm, en 3 coloris.", "Cet oreiller gonflable se plie en un petit étui pour vous accompagner en avion, en train ou en camping.", ["Matières : TPU et polyester", "Gonflé : 420 × 290 × 110 mm", "Plié : 100 × 60 mm", "Coloris : orange, bleu ou vert"]),
  "2505190210371626200": t("Étiquette de bagage en cuir", "Porte-étiquette de valise en cuir, avec ou sans fermoir, en 3 coloris.", "Cette étiquette en cuir identifie votre valise et protège vos coordonnées des regards.", ["Matière : cuir", "Modèles : étiquette simple ou étui à fermoir", "Coloris : jaune, café ou noir"]),
  "2511010559401627700": { reject: RADIO },
  "C2A1EABB-1C6D-4054-A870-1D216B7B6A96": { reject: "article hors sujet pour cette sous-catégorie" },
  "2082362085013733377": t("Set de sacs de compression pour valise", "Cubes de rangement de plusieurs tailles pour vêtements, chaussures et trousse de toilette.", "Ce set de sacs de compression organise votre valise par catégorie et gagne de la place.", ["Plusieurs tailles", "Usage : vêtements, chaussures, cosmétiques, accessoires", "Matière légère et résistante"]),
  "2611041257331615800": { reject: "article hors sujet pour cette sous-catégorie" },

  // Gourdes
  "2605120629581604400": t("Bouteille isotherme 500 ml en inox", "Gobelet isotherme en acier inoxydable 316 et 304, en 4 coloris.", GOURDE, ["Capacité : 500 ml", "Intérieur : inox 316, extérieur : inox 304", "Isolation : 12 à 24 h selon le fournisseur", "Coloris : champagne, noir et blanc, bleu roi ou or"]),
  "2606131027571638500": { reject: PRIX },
  "2605291231141617500": t("Bouteille isotherme en titane, 500 ml", "Gourde sportive à intérieur en titane pur, en 4 coloris.", GOURDE, ["Capacité : 500 ml", "Intérieur : titane pur, extérieur : alliage de titane", "Isolation : 6 à 12 h", "Coloris : vert, violet, noir ou bleu"]),
  "2606180308471600900": { reject: PRIX },
  "2606100816081603100": t("Bouteille isotherme 450 ml", "Petite bouteille à double paroi inox 316 et 304, en 3 coloris.", GOURDE, ["Capacité : 450 ml", "Intérieur : inox 316, extérieur : inox 304", "Isolation : 6 à 12 h", "Coloris : vert, gris ou jaune"]),
  "2604290538151607400": { reject: PRIX },

  // Ponchos
  "1527129444555698176": t("Poncho de pluie long pour scooter et vélo", "Poncho couvrant, tailles 3XL à 5XL selon la taille du conducteur, en 5 coloris.", "Ce poncho long couvre le conducteur et ses jambes pour rouler au sec à vélo ou à scooter.", ["Tailles : 3XL (moins de 1,55 m), 4XL (1,55 à 1,65 m), 5XL (plus de 1,65 m)", "Coloris : lilas, vert clair, blanc, vert ou noir"]),
  "2608180613371639300": { reject: "style militaire ou camouflage : hors charte" },
  "1526773892948439040": { reject: DOUBLON },

  // Portefeuilles anti-RFID
  "F7BE08BD-4E84-4C21-9824-B0DB6CAE742B": t("Portefeuille homme en cuir anti-RFID, 3 volets", "Portefeuille en cuir de vache pleine fleur, en 5 coloris.", RFID, ["Matière : cuir de vache pleine fleur", "Format : 3 volets", "Rangements : billets, monnaie, poche zippée, cartes", "Coloris : vert foncé, noir, café, marron ou bordeaux"]),
  "6F874130-698D-4A32-8D82-AC7172D66555": t("Portefeuille femme en cuir anti-RFID", "Portefeuille long en cuir de vache de 19,2 × 9,5 cm, en 6 coloris.", RFID, ["Matière : cuir de vache pleine fleur", "Dimensions : 19,2 × 9,5 × 2,5 cm", "Style rétro", "Coloris : rouge, bleu, bleu roi, café, vert ou noir"]),
  "2504251000051614000": t("Portefeuille long rétro en cuir anti-RFID", "Portefeuille femme en cuir de vache, doublure polyester, en 6 coloris.", RFID, ["Matière : cuir de vache pleine fleur", "Doublure : polyester", "Coloris : vert, marron, noir, bleu, violet-brun ou rouge"]),
};
