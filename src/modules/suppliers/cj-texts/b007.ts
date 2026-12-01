import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon fonctionnel d'un distributeur déjà retenu";

/** Lot 7 : salle de bain, bien-être, mesure, lampes (données CJ relues le 01/12/2026). */
export const B007: Record<string, CjText> = {
  // Salle de bain
  "1710476099462897664": {
    name: "Étagère d'angle murale sans perçage",
    short: "Étagère de douche en ABS qui se fixe sans percer, en blanc ou gris.",
    description: "Cette étagère d'angle se fixe au mur sans perçage pour ranger gel douche, shampoing et accessoires dans la douche ou la salle de bain.\n\n**Caractéristiques**\n- Matière : ABS\n- Pose sans perçage\n- Coloris : blanc ou gris",
  },
  "2512080945461622900": {
    name: "Étagère murale en noyer avec porte-serviettes, sans perçage",
    short: "Tablette en bois de noyer et barre porte-serviettes de 45 cm, fixation sans clou.",
    description: "Cette tablette en noyer associée à une barre porte-serviettes en cuivre de 45 cm range et décore la salle de bain. Elle se fixe sans perçage ni clou.\n\n**Caractéristiques**\n- Matières : bois de noyer, cuivre\n- 1 tablette carrée et 1 barre porte-serviettes de 45 cm\n- Pose sans perçage",
  },
  "2609301125421620700": { reject: PRIX },
  "1369569839345176576": {
    name: "Distributeur de savon moussant automatique",
    short: "Distributeur sans contact à détecteur, format compact 72 × 99 × 192 mm.",
    description: "Approchez la main : ce distributeur délivre automatiquement une dose de savon moussant, sans contact avec le flacon.\n\n**Caractéristiques**\n- Matière : ABS\n- Dimensions : 72 × 99 × 192 mm\n- Pose sur plan de travail\n- Coloris : blanc",
  },
  "6208E28D-4691-4888-AB37-0D96BA791882": { reject: "allégation de désinfection par lampe UV non étayée" },
  "1943506102470705154": {
    name: "Mini distributeur de savon à détecteur infrarouge",
    short: "Petit distributeur automatique de savon liquide pour la salle de bain ou la cuisine.",
    description: "Ce petit distributeur détecte la main grâce à son capteur infrarouge et délivre le savon automatiquement.\n\n**Caractéristiques**\n- Détection infrarouge de la main\n- Format de table compact",
  },
  "509861A3-63D8-4309-B99E-79D5F5E6297F": { reject: DOUBLON },
  "1824697054066003968": {
    name: "Distributeur de savon moussant rechargeable USB 380 ml",
    short: "Distributeur sans contact à 4 doses réglables, rechargeable par câble USB.",
    description: "Ce distributeur sans contact délivre une mousse de savon dosée selon 4 niveaux. Il se recharge en USB, sans piles à remplacer.\n\n**Caractéristiques**\n- Capacité : 380 ml\n- 4 niveaux de dosage\n- Batterie rechargeable USB",
  },
  "1875190234055102466": { reject: DOUBLON },
  "1842783738603130880": {
    name: "Flacon pompe moussant rechargeable 300 ou 500 ml",
    short: "Distributeur à pompe carré pour savon, liquide vaisselle ou lotion, à l'unité ou par 2.",
    description: "Ce flacon à pompe transforme le savon liquide en mousse. Rechargeable, il convient au savon pour les mains, au liquide vaisselle ou à la lotion.\n\n**Caractéristiques**\n- Contenance : 300 ou 500 ml\n- Pompe moussante, rechargeable\n- Coloris : blanc ou noir\n- Lot de 1 ou 2",
  },
  "F0E9B762-E195-4EC6-A88D-B70506F17D1D": { reject: PRIX },
  "1D248A83-A9D7-4631-9B18-E1D458D02136": {
    name: "Distributeur de savon automatique 300 ml",
    short: "Distributeur sans contact à détecteur, finition bois, blanc, argent ou bleu.",
    description: "Le capteur intégré reconnaît la main à quelques centimètres et délivre le savon sans avoir à appuyer, même les mains mouillées.\n\n**Caractéristiques**\n- Capacité : 300 ml\n- Détection de la main à 5 à 7 cm\n- Coloris : effet bois, bois foncé, blanc, argent, bleu ou marron",
  },
  "B2562AE3-66B0-491E-948F-FF4B86A43CCE": { reject: DOUBLON },
  "53BA86B2-8887-48FC-8EB2-9174DD56B6F9": {
    name: "Distributeur de savon automatique pingouin",
    short: "Distributeur sans contact à détecteur infrarouge, en forme de pingouin.",
    description: "Ce distributeur en forme de pingouin délivre le savon dès qu'une main s'approche, grâce à son capteur infrarouge.\n\n**Caractéristiques**\n- Matière : ABS\n- Détecteur infrarouge sans contact\n- Coloris : noir, bleu ou rose",
  },

  // Bien-être et relaxation
  "1580485961216577536": {
    name: "Masseur cervical chauffant portable avec télécommande",
    short: "Masseur pour la nuque et les épaules alimenté en USB, avec chaleur et minuterie.",
    description: "Ce masseur se pose autour du cou pour détendre la nuque et les épaules. Il diffuse une chaleur douce et se pilote avec une télécommande sans fil.\n\n**Caractéristiques**\n- Alimentation : USB\n- Chaleur intégrée, minuterie\n- Modèles : avec télécommande, ou triangle\n- Coloris : noir",
  },
  "2112810164511555585": { reject: "masseur à impulsions probable (électrostimulation) : informations insuffisantes" },
  "2504160604281614200": { reject: "informations insuffisantes sur le mode de massage" },
  "1722517028298305536": { reject: "masseur à impulsions (électrostimulation) : hors catalogue" },
  "1417319156742754304": {
    name: "Ventilateur de cou sans pales avec fonction massage",
    short: "Ventilateur tour de cou à batterie, rechargeable en USB, avec 2 points de massage.",
    description: "Ce ventilateur se porte autour du cou pour se rafraîchir les mains libres. Ses deux points de massage détendent la nuque.\n\n**Caractéristiques**\n- Fonctions : ventilation et massage\n- Alimentation : batterie rechargeable USB\n- Coloris : bleu et orange, ou gris et jaune",
  },
  "44809951-2231-45DC-82FA-A2A20FD5893E": { reject: "allégations anti-rides non étayées" },
  "1375056009382465536": { reject: "version secteur selon le modèle et informations incomplètes" },
  "1421671342956220416": { reject: "allégations esthétiques non étayées" },
  "B56D71D8-8E45-4A66-B9D5-F05D9D61210B": { reject: "électrostimulation par électrodes : hors catalogue" },

  // Mesure et précision
  "1549966516106571776": { reject: PRIX },
  "1737433340359221248": {
    name: "Mètre ruban et télémètre laser 40 m",
    short: "Mètre à double graduation avec télémètre laser, grand écran et crochet aimanté.",
    description: "Cet outil 2 en 1 associe un mètre ruban à un télémètre laser de 40 m, avec mémorisation des mesures. Son crochet aimanté facilite les mesures seul.\n\n**Caractéristiques**\n- Télémètre laser : portée 40 m\n- Ruban gradué des deux côtés\n- Grand écran, historique des mesures\n- Crochet aimanté\n\n**Conseil d'utilisation** : ne dirigez jamais le faisceau vers les yeux.",
  },
  "2509260909331617100": {
    name: "Mètre ruban 2 en 1 avec télémètre laser 50 m",
    short: "Calcul de surface, de volume et Pythagore, batterie rechargeable longue durée.",
    description: "Ce mètre ruban intègre un télémètre laser de 50 m qui calcule aussi surfaces, volumes et distances indirectes (Pythagore).\n\n**Caractéristiques**\n- Télémètre laser : portée 50 m\n- Calculs : surface, volume, Pythagore\n- Batterie rechargeable : plus de 7 h de mesure continue\n\n**Conseil d'utilisation** : ne dirigez jamais le faisceau vers les yeux.",
  },
  "33C9671E-2C50-490F-B94E-865904ABD690": { reject: PRIX },
  "1544197264808357888": { reject: PRIX },
  "1549652431938793472": { reject: PRIX },
  "1407989446791532544": {
    name: "Mètre ruban acier 5 m avec télémètre laser",
    short: "Ruban de 5 m et télémètre laser de 30 ou 40 m, calcul Pythagore, recharge USB.",
    description: "Ce mètre combine un ruban acier de 5 m et un télémètre laser pour les grandes distances, avec calcul de Pythagore pour les mesures indirectes.\n\n**Caractéristiques**\n- Ruban acier : 5 m\n- Télémètre laser : 30 m ou 40 m\n- Matières : ABS et acier\n- Dimensions : 82 × 41 × 80 mm, 346 g\n- Recharge USB\n\n**Conseil d'utilisation** : ne dirigez jamais le faisceau vers les yeux.",
  },
  "1702148381629485056": { reject: PRIX },
  "1634747532750368768": { reject: PRIX },
  "719D7E56-10B9-48D0-88F8-18C94033347F": { reject: PRIX },
  "1436571332551774208": {
    name: "Télémètre laser numérique 40 m",
    short: "Mesure de distance de 0,05 à 40 m, batterie lithium, 4 coloris.",
    description: "Ce télémètre laser compact mesure les distances jusqu'à 40 m en un instant, pour les travaux, l'aménagement ou le bricolage.\n\n**Caractéristiques**\n- Portée : 0,05 à 40 m\n- Batterie lithium\n- Dimensions : 10 × 10 × 6 cm\n- Coloris : noir et rouge, noir et argent, noir et or, bleu et argent\n\n**Conseil d'utilisation** : ne dirigez jamais le faisceau vers les yeux.",
  },
  "1440927142346100736": { reject: PRIX },
  "1454012968156139520": { reject: PRIX },
  "1440251653071704064": { reject: "informations CJ insuffisantes" },
  "2611041026161606200": { reject: PRIX },

  // Lampes torches
  "1386963681069371392": { reject: "réplique d'une lampe tactique de marque" },
  "670EC54A-1F2B-4262-890C-0EFDE1971DDB": {
    name: "Lampe torche LED zoomable étanche",
    short: "Lampe puissante à mise au point réglable, avec ou sans chargeur.",
    description: "Cette lampe torche LED à focale réglable éclaire large ou loin selon vos besoins. Étanche et antidérapante, elle accompagne le camping, la randonnée ou le vélo.\n\n**Caractéristiques**\n- Zoom réglable\n- Résistante à la pluie\n- Poignée antidérapante\n- Livrée avec ou sans chargeur",
  },
  "1359693057011879936": {
    name: "Lampe torche rechargeable 2 000 lumens",
    short: "5 modes d'éclairage dont SOS, jusqu'à 140 h en mode économique.",
    description: "Cette lampe torche rechargeable délivre jusqu'à 2 000 lumens pour éclairer loin en extérieur, avec 5 modes pour adapter l'éclairage et l'autonomie.\n\n**Caractéristiques**\n- Flux : 2 000, 560, 200 ou 25 lumens, et mode SOS\n- Autonomie : 3 h, 5 h, 15 h ou 140 h selon le mode\n- Batterie rechargeable",
  },
  "B75E85EA-3072-4D18-AF99-111558B3214E": {
    name: "Lampe montre LED rechargeable avec boussole",
    short: "Lampe au poignet avec affichage de l'heure, 4 modes, recharge USB.",
    description: "Portée au poignet, cette lampe LED garde les mains libres pour courir, pêcher ou bricoler. Elle affiche l'heure et intègre une boussole.\n\n**Caractéristiques**\n- LED R2, 100 à 240 lumens, portée 50 à 100 m\n- 4 modes d'éclairage\n- Autonomie : 2 à 3,5 h\n- Recharge USB\n- Affichage de l'heure et boussole",
  },
  "A5B6BC97-D61E-476B-82C8-FEF251489B1F": { reject: "informations CJ incohérentes (durée de vie 2 à 75 h)" },
  "F500A012-F607-4D40-8054-EE89A8D95A4E": {
    name: "Lampe tour de cou LED mains libres",
    short: "Lampe à porter autour du cou, 600 ou 1 200 lumens, pour travailler ou marcher la nuit.",
    description: "Cette lampe se porte autour du cou et éclaire devant vous en laissant les deux mains libres, pour le bricolage, les sorties nocturnes ou les urgences.\n\n**Caractéristiques**\n- Port autour du cou, mains libres\n- Flux : 600 ou 1 200 lumens selon le modèle\n- Coloris : gris et noir",
  },
  "EA68F64F-CAE4-45D5-9FEC-C6951372D766": { reject: "lampe à laser pour fixation sur rail : accessoire d'arme" },
  "2412230339261624700": {
    name: "Mini lampe torche LED rechargeable",
    short: "Lampe de poche compacte de 3 à 10 W, avec option aimant à l'arrière.",
    description: "Cette mini lampe LED tient dans la poche et se recharge par câble. Certains modèles ont un aimant à l'arrière pour la fixer sur une surface métallique.\n\n**Caractéristiques**\n- Puissance : 3 W ou 10 W selon le modèle\n- Recharge par câble (fourni)\n- 4 modèles, avec ou sans aimant",
  },
  "1386593393358016512": { reject: "produit de marque tierce, authenticité non garantie" },
  "1621426172523458560": {
    name: "Lampe torche zoom en aluminium avec fonction batterie externe",
    short: "Lampe 30 W rechargeable, zoom optique, peut recharger un téléphone.",
    description: "Cette lampe en alliage d'aluminium combine un faisceau puissant à zoom optique et une fonction batterie externe pour dépanner un téléphone.\n\n**Caractéristiques**\n- Matière : alliage d'aluminium\n- Puissance : 30 W, LED\n- Zoom optique\n- Recharge directe, protection contre la surcharge\n- Fonction batterie externe\n- Modèles : court (P985) ou long (P980)",
  },
  "C1AA76E8-7768-4A2F-B3D8-A69669C0E462": { reject: "phare de moto : homologation routière non attestée" },
  "1F616F58-C55B-4EA3-B5C0-F1B78D7E9AAB": {
    name: "Lampe frontale LED multi-sources ZK20",
    short: "Frontale à LED centrale et 2 LED latérales, plusieurs modes dont économie.",
    description: "Cette lampe frontale associe une LED principale et deux LED auxiliaires pour éclairer loin ou large, avec un mode économie d'énergie.\n\n**Caractéristiques**\n- Sources : LED L2, 2 LED T6 et COB\n- Plusieurs modes d'éclairage\n- Lentille plate",
  },
};
