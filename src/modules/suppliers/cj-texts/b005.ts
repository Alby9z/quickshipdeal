import type { CjText } from "./index";

const EPI_MOTO = "gants moto : équipement de protection individuelle, homologation CE (EN 13594) non attestée par CJ";
const PRIX = "prix de vente trop élevé pour ce type d'article";

/** Lot 5 : éclairage, bureau, jardin, coiffure, sacs (données CJ relues le 01/12/2026). */
export const B005: Record<string, CjText> = {
  "AFA06B22-41F5-4B10-AD1F-533ECDB3677B": {
    name: "Réglette LED rechargeable à détecteur de mouvement",
    short: "Lampe LED sans fil qui s'allume à votre passage, pour placard, couloir ou escalier.",
    description: "Cette réglette LED s'allume automatiquement quand elle détecte un mouvement, puis s'éteint d'elle-même. Rechargeable, elle se pose sans câblage dans un placard, une penderie, un couloir ou le long d'un escalier.\n\n**Caractéristiques**\n- Détecteur de mouvement intégré\n- Batterie rechargeable\n- 24 LED : 190 × 30 × 14 mm\n- 40 LED : 300 × 30 × 14 mm\n- 60 LED : 400 × 30 × 14 mm\n- Lumière : blanc chaud ou blanc froid",
  },
  "F3D725C8-60EE-4AAE-BCAC-DDE0F42F1858": {
    name: "Veilleuse LED oiseaux sur bûche à détecteur de mouvement",
    short: "Veilleuse décorative en bois naturel, lumière chaude 3 200 K, s'allume à votre approche.",
    description: "Posés sur une bûche de bois naturel, ces petits oiseaux lumineux diffusent une lumière chaude dès qu'ils détectent un mouvement, jusqu'à 4 m. Une veilleuse décorative pour une chambre, une entrée ou un couloir.\n\n**Caractéristiques**\n- Matières : bois naturel, ABS, PC, silicone\n- Dimensions : 300 × 180 × 180 mm\n- Puissance : 0,5 W, alimentation 5 V 1 A\n- Température de couleur : 3 200 K\n- Détection : jusqu'à 4 m\n- Modèles : 2 oiseaux et 2 œufs, oiseaux rouges et 2 œufs, ou 2 oiseaux et 1 œuf",
  },
  "1459731864070787072": { reject: "informations et variantes CJ incomplètes (modèles enfants mélangés)" },
  "5DB92F4C-EF47-4679-91AF-2E68A314AE7E": {
    name: "Support d'ordinateur portable pliant en aluminium",
    short: "Rehausseur ergonomique pliable en forme de lunettes, sans montage, à emporter partout.",
    description: "Ce support surélève votre ordinateur portable pour une posture plus confortable et une meilleure ventilation. Il se déplie instantanément, sans montage, et se range dans un sac pour le bureau, la maison ou le voyage.\n\n**Caractéristiques**\n- Matière : aluminium\n- Pliable et portable, sans montage\n- Coloris : noir ou gris",
    category: "high-tech-accessoires-informatiques",
  },
  "1730138699335208960": {
    name: "Table de lit pliable pour ordinateur portable",
    short: "Petite table pour travailler ou regarder un film depuis le lit ou le canapé.",
    description: "Cette table de lit permet de poser un ordinateur portable, une tablette ou un livre devant vous quand vous êtes installé au lit ou dans le canapé.\n\n**Caractéristiques**\n- Matière : PU\n- Modèles : rainuré, élargi ou amélioré\n- Contenu : 1 table",
  },
  "3A47F9FE-D68F-465B-B36D-67030C76FC54": {
    name: "Support d'ordinateur portable réglable en hauteur",
    short: "Support pliant en aluminium avec patins en silicone, pour ordinateurs de 7 à 15 pouces.",
    description: "Ce support en aluminium relève l'écran à hauteur des yeux et laisse circuler l'air sous l'ordinateur pour limiter la surchauffe. Ses patins en silicone maintiennent l'appareil en place.\n\n**Caractéristiques**\n- Matière : aluminium, patins en silicone\n- Hauteur réglable, pliable\n- Compatibilité : ordinateurs portables et tablettes, idéalement de 7 à 15 pouces",
    category: "high-tech-accessoires-informatiques",
  },
  "1379720698729205760": {
    name: "Support d'ordinateur portable ergonomique à 6 hauteurs",
    short: "Rehausseur pliant en aluminium, 6 niveaux de hauteur pour une posture plus confortable.",
    description: "Ce support en aluminium propose six hauteurs pour placer l'écran au bon niveau et soulager la nuque. Pliant et léger, il se glisse dans un sac.\n\n**Caractéristiques**\n- Matière : aluminium\n- 6 positions de hauteur\n- Pliable et portable\n- Coloris : blanc, blanc avec housse rigide, ou noir",
    category: "high-tech-accessoires-informatiques",
  },
  "1425020693506035712": {
    name: "Tablette de voiture pour siège arrière",
    short: "Tablette réglable à fixer au siège avant, pour ordinateur, repas ou devoirs en route.",
    description: "Fixée au dossier du siège avant, cette tablette offre aux passagers arrière une surface stable pour poser un ordinateur portable, un repas ou un cahier pendant les trajets.\n\n**Caractéristiques**\n- Fixation sur le siège avant, hauteur réglable\n- Coloris : argent ou gris sidéral",
    category: "quotidien-accessoires-auto",
  },
  "2611060917161620300": {
    name: "Support vertical d'ordinateur portable effet bois",
    short: "Support de bureau finition bois avec rangement, pour gagner de la place et ventiler l'ordinateur.",
    description: "Ce support range votre ordinateur portable à la verticale pour libérer le bureau, tout en favorisant la circulation de l'air. Sa finition bois s'accorde avec un intérieur chaleureux.\n\n**Caractéristiques**\n- Finition effet bois\n- Modèles : cerisier avec porte-stylos, cerisier pivotant, ou gris grès pivotant",
  },
  "1590539789022015488": {
    name: "Tablier de jardinage en toile cirée",
    short: "Tablier imperméable en toile, taille unique 65 × 56 cm, pour jardiner les mains libres.",
    description: "Ce tablier en toile cirée protège vos vêtements de la terre et de l'eau pendant le jardinage ou le rempotage.\n\n**Caractéristiques**\n- Matière : toile cirée, imperméable\n- Dimensions : 65 × 56 cm, taille unique\n- Sans manches\n- Coloris : kaki",
  },
  "1442662027054157824": { reject: "description CJ incohérente (pot de fleurs « avec Wi-Fi »)" },
  "F8BCA9AD-1B67-4299-8709-CA7DBE93CDF8": {
    name: "Tuyau d'arrosage extensible avec pistolet multi-jets",
    short: "Kit tuyau et pistolet en alliage pour arroser le jardin ou laver la voiture.",
    description: "Ce kit réunit un tuyau d'arrosage et un pistolet en alliage à plusieurs jets, pour arroser les plantations, nettoyer la terrasse ou laver la voiture.\n\n**Caractéristiques**\n- Pistolet en alliage\n- Jets : éventail, cône creux, jet direct, douche\n- Longueurs : 7,5 m, 15 m ou 30 m",
  },
  "1433334955399843840": {
    name: "Coupleur de graissage autobloquant",
    short: "Embout de pompe à graisse en acier inoxydable qui se verrouille sur le graisseur.",
    description: "Ce coupleur se verrouille sur le graisseur pour injecter la graisse sans fuite, puis se libère facilement. Pratique pour l'entretien des machines, engins et véhicules.\n\n**Caractéristiques**\n- Matière : acier inoxydable\n- Verrouillage automatique sur le graisseur\n- Déverrouillage facile",
    category: "bricolage-outillage-a-main",
  },
  "2067983128681504770": {
    name: "Pistolet d'arrosage haute pression avec tuyau",
    short: "Pistolet à jet puissant à raccorder au robinet, pour la voiture et le jardin.",
    description: "Raccordé à un robinet, ce pistolet augmente la pression de l'eau pour laver la voiture, nettoyer les sols extérieurs ou arroser.\n\n**Caractéristiques**\n- Raccordement au robinet domestique\n- Tuyau souple : 2,5 m ou 5 m",
  },
  "2604140128381637500": { reject: "gants de protection (EPI) : marquage CE non attesté par CJ" },
  "1384338500534538240": {
    name: "Gants de réception antidérapants pour football américain et rugby",
    short: "Gants en microfibre avec paume en silicone pour mieux attraper le ballon.",
    description: "Ces gants à paume en silicone améliorent l'adhérence pour attraper et tenir le ballon, au football américain, au rugby ou au baseball.\n\n**Caractéristiques**\n- Matière : microfibre, paume en silicone\n- Pour adultes\n- Tailles : S, M ou L\n- Coloris : blanc ou rouge",
    category: "sport-accessoires-de-sport",
  },
  "1402466550107213824": { reject: EPI_MOTO },
  "2505240809371611700": { reject: EPI_MOTO },
  "8F2FE4CF-2590-4FCC-A853-86A97F49E54F": { reject: EPI_MOTO },
  "E1E4F9C7-585D-4AFF-8E69-7FE89D2B1526": { reject: EPI_MOTO },
  "2119789247784210434": { reject: "complément alimentaire : hors catalogue" },
  "2512030706231617800": { reject: PRIX },
  "2607301158001610800": { reject: "composition des extensions non précisée par CJ" },
  "FF004FDC-08D3-4F02-AFEA-EFF554B9002A": {
    name: "Lot de 4 pinces à cheveux rétro en cuivre",
    short: "Pinces de 7 cm pour maintenir une coiffure plaquée sur les tempes.",
    description: "Ces pinces en cuivre maintiennent les cheveux sur les côtés pendant le coiffage, pour une coupe plaquée ou une coiffure rétro.\n\n**Caractéristiques**\n- Matière : cuivre\n- Longueur : 7 cm, largeur 2,5 cm\n- Contenu : lot de 4 pinces",
  },
  "1693554298359123968": { reject: "article peu clair (chouchou-montre) et prix trop élevé" },
  "1649045816314695680": { reject: PRIX },
  "2097239442089070594": {
    name: "Coffret satin : masque de nuit, chouchou et taie d'oreiller",
    short: "Set 3 pièces en satin dans une boîte cadeau, pour le sommeil et le soin des cheveux.",
    description: "Ce coffret réunit un masque de nuit, un grand chouchou et une taie d'oreiller à rabat en satin. Le satin glisse sur les cheveux et la peau pendant la nuit. Présenté dans une boîte, il fait une jolie idée cadeau.\n\n**Caractéristiques**\n- Matière : satin\n- Contenu : 1 masque de nuit, 1 chouchou, 1 taie d'oreiller, 1 boîte de rangement\n- Nombreux coloris : bleu marine, rose, noir, argent, gris, violet…",
  },
  "1F1EB3EF-69A9-4D96-8E50-03356D191D4D": {
    name: "Brosse démêlante électrique à vibrations",
    short: "Brosse dont les dents oscillent pour défaire les nœuds en douceur et masser le cuir chevelu.",
    description: "Les dents de cette brosse oscillent pendant le brossage pour dénouer progressivement les nœuds, même sur des cheveux difficiles, tout en massant le cuir chevelu. Le résultat varie selon le type de cheveux.\n\n**Caractéristiques**\n- Fonction démêlante par oscillation\n- Massage du cuir chevelu",
  },
  "1476734653796880384": { reject: "informations CJ insuffisantes (description limitée aux délais de livraison)" },
  "1634514116339978240": {
    name: "Brosse à cheveux autonettoyante à coussin d'air",
    short: "Brosse antistatique à coussin d'air ; un bouton fait sortir les cheveux restés dans les picots.",
    description: "Le coussin d'air de cette brosse masse le cuir chevelu pendant le coiffage. Un bouton pousse les cheveux accumulés hors des picots pour la nettoyer en un geste.\n\n**Caractéristiques**\n- Coussin d'air, effet antistatique\n- Nettoyage en un bouton\n- Coloris : vert, rose ou blanc",
  },
  "2104428549241352194": {
    name: "Peigne 2 en 1 démêlant et anti-nœuds pour chien et chat",
    short: "Peigne à lames inox qui démêle et retire les bourres, avec verrou de sécurité.",
    description: "Ce peigne passe d'un geste du mode démêlant au mode coupe-nœuds. Ses dents en acier inoxydable espacées de 2 mm retirent les bourres et les poils morts, et un bouton facilite le nettoyage.\n\n**Caractéristiques**\n- 2 modes : démêlage et retrait des nœuds\n- Lames en acier inoxydable, espacement de 2 mm\n- Verrou de sécurité\n- Nettoyage en un clic",
    category: "animaux-toilettage-et-entretien",
  },
  "1355468285767979008": {
    name: "Recourbe-cils chauffant rechargeable USB",
    short: "Recourbe-cils électrique à recharge USB pour une courbure qui tient dans la journée.",
    description: "Ce recourbe-cils chauffe doucement pour courber les cils et fixer la courbure plus longtemps qu'une pince classique.\n\n**Caractéristiques**\n- Coque en résine ABS\n- Recharge USB : environ 3 h de charge pour 1 h 30 d'utilisation\n- Coloris : blanc",
    category: "beaute-accessoires-beaute",
  },
  "A27AF5B1-6296-43C4-9634-4312432D2191": {
    name: "Boucleur automatique sans fil rechargeable USB",
    short: "Fer à boucler céramique tourmaline portable, 4 températures et écran LCD.",
    description: "Ce boucleur sans fil enroule automatiquement la mèche pour former des boucles régulières. Rechargeable en USB, il vous suit en voyage.\n\n**Caractéristiques**\n- Élément chauffant : céramique tourmaline, diamètre 15 mm maximum\n- 4 niveaux de température, écran LCD\n- Pour cheveux secs\n- Recharge USB\n- Coloris : gris ou rose",
  },
  "056EF499-FD35-46CE-942C-FC58DF1EC042": {
    name: "Lisseur sans fil rechargeable",
    short: "Lisseur à plaques portable, recharge micro-USB, jusqu'à 205 °C.",
    description: "Ce lisseur sans fil fonctionne sur batterie pour des retouches où que vous soyez. Il se recharge en micro-USB.\n\n**Caractéristiques**\n- Matières : PC, PA66\n- Température : jusqu'à 205 °C\n- Recharge : câble micro-USB de 1 m, 3 à 4 h de charge\n- Coloris : noir, rouge, blanc nacré ou rose",
  },
  "1392000993897615360": {
    name: "Recourbe-cils chauffant de précision",
    short: "Recourbe-cils électrique fin pour courber les cils sans les pincer.",
    description: "Sa tête fine permet de courber précisément les cils, y compris ceux des coins de l'œil, pour un effet naturel et durable.\n\n**Caractéristiques**\n- Matière : ABS\n- Dimensions : 23 × 23 × 145 mm\n- Coloris : blanc ou noir",
    category: "beaute-accessoires-beaute",
  },
  "A8131022-B65B-44DB-A228-BA1A0EE43244": {
    name: "Boucleur et lisseur automatique sans fil 2 en 1",
    short: "Appareil rechargeable USB pour boucler ou lisser, céramique tourmaline, 10 réglages.",
    description: "Cet appareil sans fil sert à la fois à boucler et à lisser, sur cheveux secs ou humides. Rechargeable en USB, il se glisse dans un sac.\n\n**Caractéristiques**\n- Élément chauffant : céramique tourmaline, diamètre 16 à 20 mm\n- 10 niveaux de température\n- Recharge USB\n- Coloris : vert indigo",
  },
  "766295EB-067E-45F0-801D-BD16800C093C": {
    name: "Sac bandoulière en cuir de vache",
    short: "Petit sac bandoulière en cuir pleine fleur, doublure polyester, 4 coloris.",
    description: "Ce sac bandoulière en cuir de vache pleine fleur accompagne vos sorties avec l'essentiel : téléphone, portefeuille et clés.\n\n**Caractéristiques**\n- Matière : cuir de vache pleine fleur\n- Doublure : polyester\n- Coloris : bordeaux, violet, bleu foncé ou noir",
  },
  "90E5183B-E2BE-455C-AF21-E93A00DD8EF5": {
    name: "Pochette bandoulière pour téléphone",
    short: "Petit sac vertical zippé aux couleurs vives, avec poche pour téléphone.",
    description: "Cette pochette bandoulière légère garde votre téléphone et vos petits objets à portée de main.\n\n**Caractéristiques**\n- Matière : polyester\n- Fermeture éclair\n- Poche pour téléphone\n- Coloris : violet, orange, vert ou noir",
  },
  "27F3F44C-D69D-49EF-B499-63CB9DEBC1E7": {
    name: "Cartable bandoulière en cuir tanné végétal",
    short: "Sac façon cartable anglais en cuir de vache, 26,5 × 19,5 × 9,5 cm.",
    description: "Inspiré des cartables anglais, ce sac en cuir de vache tanné végétal est teint dans la masse. Sa fermeture magnétique et ses deux poches latérales en font un sac du quotidien élégant.\n\n**Caractéristiques**\n- Matière : cuir de vache tanné végétal, sans doublure\n- Dimensions : 26,5 × 19,5 × 9,5 cm\n- Fermeture magnétique, une poche de chaque côté\n- Coloris : vert foncé, rouge, camel ou marron foncé",
  },
  "85599BF7-968E-4CDE-8218-F090E0780712": {
    name: "Sacoche bandoulière homme en tissu Oxford",
    short: "Sacoche déperlante avec poches pour papiers et téléphone.",
    description: "Cette sacoche en tissu Oxford déperlant organise vos affaires grâce à ses poches intérieures pour papiers, téléphone et objets de valeur.\n\n**Caractéristiques**\n- Matière : tissu Oxford déperlant\n- Fermeture éclair\n- Poches : porte-papiers, téléphone, poche zippée, poche cachée\n- Coloris : marron, bleu, noir, gris, gris clair, noir et rouge",
  },
  "B9C1C9DD-4797-4F03-8956-5D313BC6F574": {
    name: "Sac seau bandoulière en simili-cuir",
    short: "Sac seau à porter en bandoulière ou à l'épaule, pour le bureau comme le week-end.",
    description: "Ce sac seau en simili-cuir se porte en bandoulière ou à l'épaule et accompagne aussi bien les journées de travail que les sorties.\n\n**Caractéristiques**\n- Matière : PU, doublure PU\n- Port : bandoulière ou épaule\n- Coloris : blanc, noir, café ou marron",
  },
  "E6407BA6-BD6C-43EA-B436-E78C8E7C14B4": {
    name: "Sac d'épaule pour ordinateur portable en simili-cuir",
    short: "Sac femme noir pour transporter ordinateur et affaires de bureau.",
    description: "Ce sac d'épaule en simili-cuir accueille un ordinateur portable et les affaires de la journée, pour le bureau ou les déplacements.\n\n**Caractéristiques**\n- Matière : PU, doublure polyester\n- Coloris : noir",
  },
};
