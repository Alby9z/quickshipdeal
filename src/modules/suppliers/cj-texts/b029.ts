import type { CjText } from "./index";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

const DOUBLON = "doublon fonctionnel d'un produit déjà retenu";
const MARQUE = "accessoire dédié à une marque tierce ou marque citée dans le titre ou la fiche";
const INSUFFISANT = "informations CJ insuffisantes ou incohérentes pour rédiger une fiche fiable";
const PRIX = "prix très au-dessus du marché pour ce type de produit";
const VETEMENT = "vêtement : hors de l'offre de la boutique";
const TABAC = "accessoire pour le tabac : hors de l'offre de la boutique";

/** Lot 29 : jouets chien, déco, ceinture, bagagerie, sécurité (données CJ relues le 02/12/2026). */
export const B029: Record<string, CjText> = {
  "1850806989648449536": { reject: "allégation de stérilisation UVC non justifiée" },
  "1659758756546629632": { reject: DOUBLON },
  "1748302991692025856": { reject: DOUBLON },
  "2120594208194113538": { reject: INSUFFISANT },
  "60184903-4275-4492-945C-3E73D0376AA0": t("Tapis de fouille pour chien", "Tapis en peluche de 55 × 55 cm pour cacher les friandises, lavable.", "Ce tapis de fouille stimule le flair du chien : on cache les croquettes dans les replis et il les cherche avec son museau. Il occupe l'animal et ralentit la prise de nourriture.", ["Matière : peluche", "Dimensions : 55 × 55 cm", "Lavable"]),
  "2091081799729209346": t("Jouet de fouille « potager » avec 12 carottes", "Potager en peluche où cacher des friandises, 12 carottes amovibles.", "Le chien tire les carottes en peluche hors du potager pour trouver les friandises cachées. Les carottes servent aussi de jouets à lancer ou à tirer.", ["12 carottes en peluche amovibles", "Cachettes pour friandises", "Jeu de flair et d'occupation", "Poids : environ 470 g"]),
  "2601071206241615300": { reject: VETEMENT },
  "2609300957581622100": { reject: VETEMENT },
  "2601240951201637500": { reject: VETEMENT },
  "2608210848291630300": { reject: VETEMENT },
  "4518B871-0BDA-4020-9431-C9A2784F7068": { reject: DOUBLON },
  "1646797738459279360": { reject: INSUFFISANT },
  "1426745376752406528": { reject: INSUFFISANT },
  "1607716129512894464": { reject: VETEMENT },
  "1449613575076319232": { reject: VETEMENT },
  "1389850402207436800": t("Coussin teckel en peluche", "Long coussin en forme de teckel, à poser sur le lit ou le canapé.", "Ce coussin en forme de teckel sert d'oreiller pour la sieste, de coussin lombaire ou simplement de décoration douce sur un lit ou un canapé.", ["Forme : teckel, coloris marron", "Garnissage : ouate de polyester", "Poids : environ 1,35 kg"], "maison-decoration-interieure"),
  "1447786828395581440": t("Crochets adhésifs en inox, lot de 5", "Patères autocollantes en acier inoxydable brossé, sans perçage.", "Ces crochets se collent sans perçage pour suspendre serviettes, peignoirs, chapeaux ou torchons dans la salle de bain ou l'entrée.", ["Lot de 5 crochets", "Matière : acier inoxydable 304 brossé", "Dimensions : 45 × 45 × 30 mm", "Fixation adhésive, sans perçage"]),
  "1717462404390465536": { reject: MARQUE },
  "2119810523773059073": { reject: INSUFFISANT },
  "B7266110-AC62-4E82-80B0-E06498B37293": { reject: "ampoule sur secteur et connectée Wi-Fi : conformité CE (basse tension et RED) non attestée" },
  "1553661013634068480": { reject: MARQUE },
  "1599312347468935168": t("Pochette téléphone en cuir avec dragonne", "Petite pochette zippée avec emplacements pour téléphone, cartes et monnaie.", "Cette pochette en cuir se porte au poignet grâce à sa dragonne et réunit téléphone, cartes, billets et monnaie pour sortir léger.", ["Matière : cuir", "Fermeture zippée", "Compartiments : téléphone, cartes, billets, monnaie", "Dragonne de poignet", "Poids : environ 145 g"]),
  "DD0D79FE-7E22-4C27-9A2C-78AFAAC5F9B2": { reject: MARQUE },
  "5761D981-391B-4A22-AFEA-90B4D8FB09E8": t("Bracelet de montre large en cuir de vache", "Bracelet en cuir pleine fleur de 4 mm, largeurs 22 à 26 mm.", "Ce bracelet large en cuir de vache épais donne un style robuste à une montre à anses classiques. Boucle ardillon en acier inoxydable, noire ou acier.", ["Matière : cuir de vache pleine fleur", "Épaisseur : environ 4 mm", "Largeur : 22, 24 ou 26 mm", "Longueur : environ 120 + 80 mm", "Boucle ardillon en acier inoxydable, noire ou acier"]),
  "1553747824741986304": { reject: MARQUE },
  "1551402584743882752": { reject: TABAC },
  "1532256359029420032": { reject: INSUFFISANT },
  "1523603546707603456": { reject: INSUFFISANT },
  "2113920584904146945": { reject: TABAC },
  "C3FE130E-73AE-4C66-9076-610A54D473F0": t("Ceinture en toile pour homme", "Ceinture en sangle de 3,5 cm, boucle en alliage de zinc, longueur ajustable.", "Cette ceinture en toile robuste se coupe à la longueur voulue. Sa boucle en alliage de zinc la rend facile à ajuster au quotidien.", ["Matière : polyester", "Largeur : 3,5 cm", "Longueurs : 110 à 160 cm, recoupable", "Boucle en alliage de zinc", "Plusieurs coloris : kaki, noir, rouge, gris foncé, saphir"]),
  "2602020941191606500": { reject: INSUFFISANT },
  "2609230601061611900": t("Sac de voyage rétro en toile", "Sac polochon en toile épaisse pour week-end et déplacements.", "Ce sac de voyage au style rétro est en toile résistante. Il convient aux week-ends, aux voyages d'affaires et au sport.", ["Matière : toile", "Style rétro", "Coloris : noir, bleu foncé, gris, vert armée ou café", "Poids : environ 1,25 kg"], "quotidien-voyage"),
  "1412244942536970240": { reject: PRIX },
  "1559410940662263808": t("Plateaux muraux en paille tressée, lot de 3", "Trois plateaux décoratifs en fibres végétales tressées, 23, 28 et 33 cm.", "Ces trois plateaux en fibres végétales tressées à la main s'accrochent au mur pour une décoration naturelle, ou se posent sur une table.", ["Lot de 3 : diamètres 23, 28 et 33 cm", "Matière : fibres végétales tressées", "Fabrication artisanale"], "maison-decoration-interieure"),
  "2608170212401629700": t("Gobelets isothermes avec paille, lot de 2", "Deux gobelets de 400 ml en inox double paroi, avec couvercle et paille.", "Ces gobelets en acier inoxydable à double paroi gardent les boissons à température. Ils sont livrés par deux, avec couvercle et paille.", ["Lot de 2 gobelets", "Capacité : 400 ml chacun", "Matière : acier inoxydable 304 double paroi", "Dimensions : 13 cm de haut, 8 cm de diamètre"]),
  "6C23B291-9776-4161-BB46-64115494720B": { reject: DOUBLON },
  "0E29E267-4FB1-4F75-B924-BC83D54B1631": { reject: MARQUE },
  "1790664686162161664": t("Antivol pliant pour vélo", "Antivol articulé en alliage de zinc, se replie pour le transport.", "Cet antivol articulé se déplie pour attacher un vélo, une trottinette ou un scooter, puis se replie pour être rangé facilement.", ["Tête en alliage de zinc", "Corps articulé pliable", "Coloris : noir", "Poids : environ 500 g"], "sport-cyclisme-et-mobilite"),
  "2510170727051650700": { reject: DOUBLON },
  "1560463646151684096": { reject: DOUBLON },
  "1597528166489403392": { reject: "présenté comme accessoire d'autodéfense : hors de l'offre de la boutique" },
};
