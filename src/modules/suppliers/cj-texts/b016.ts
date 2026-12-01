import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes pour rédiger une fiche fiable";
const HORS_SUJET = "article hors sujet pour cette sous-catégorie";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});
const BRACELET = "Ce bracelet de remplacement change le style de votre montre connectée en quelques secondes. Vérifiez la taille de votre boîtier avant de commander.";

/** Lot 16 : chiens, couchages, camping, hamacs, vélo, gadgets, bracelets de montre (données CJ relues le 01/12/2026). */
export const B016: Record<string, CjText> = {
  // Chiens
  "2609080334101615700": { reject: "équipement tactique : hors charte" },
  "1448523583327440896": { reject: HORS_SUJET },
  "1637035880273686528": { reject: HORS_SUJET },
  "1215655E-6C4C-48A1-B09D-55E3D7DAEB19": t("Harnais et laisse pour chien en maille respirante", "Ensemble harnais et laisse en tissu Oxford et maille aérée, tailles S et M.", "Ce harnais confortable répartit la traction sur le poitrail de votre chien, et sa maille respirante limite l'échauffement pendant les promenades.", ["Matières : tissu Oxford, maille respirante, attaches en alliage de zinc", "Tailles : S ou M", "Coloris : bleu-vert, gris-noir ou noir-rouge"]),
  "1414474413209948160": { reject: PRIX },
  "17B87B75-2323-4A62-AE23-953A9AF3BF1C": { reject: DOUBLON },
  "1475058673796648960": t("Laisse extensible pour chien, 1,20 à 1,50 m", "Laisse en nylon élastique qui amortit les à-coups, en 3 coloris.", "Sa partie élastique absorbe les tractions soudaines de votre chien, pour des promenades plus confortables pour vous comme pour lui.", ["Matière : nylon", "Largeur : 2 cm", "Longueur : 120 à 150 cm (extensible)", "Coloris : orange, cyan ou bleu foncé"]),
  "A84B73D5-6105-41BB-9A9A-FCBC15B17293": { reject: INFO },

  // Couchages et confort
  "2408230724461625700": t("Panier ovale douillet pour chien et chat", "Couchage à rebords de 48 × 50 × 15 cm, en 7 coloris.", "Ce panier ovale à rebords offre à votre animal un coin rassurant où se lover pour dormir.", ["Dimensions : 48 × 50 × 15 cm", "Coloris : noir, marron, bleu foncé, vert, kaki, bleu turquoise ou marron clair"]),
  "1493778999162310656": t("Panier douillet « clown » pour animal", "Couchage moelleux de 55 × 55 × 18 cm, en rouge ou bleu.", "Ce panier en tissu au motif amusant accueille chats et petits chiens pour de longues siestes.", ["Matière : tissu", "Dimensions : 55 × 55 × 18 cm", "Coloris : rouge ou bleu"]),
  "2504230745551623600": { reject: INFO },
  "4C10BAA1-F443-4646-AD52-C217C042D5D3": { reject: "appareil chauffant sur secteur : conformité CE (basse tension) non attestée" },
  "C6435352-396E-47B1-AA64-9062D9B40449": t("Tapis de fouille en coton pour chien", "Tapis à cacher les friandises, pour stimuler le flair, en 4 coloris.", "Dissimulez croquettes et friandises dans les replis de ce tapis : votre chien les cherche avec sa truffe, ce qui l'occupe et ralentit sa prise de nourriture.", ["Matières : bandes de coton et ouate", "Coloris : gris, rouge, marron ou vert"]),
  "1546315338663604224": t("Plaid-cape en coton pour chat", "Petite couverture à porter, 100 % coton, tailles S à L.", "Cette cape douce garde votre chat au chaud pendant les journées fraîches.", ["Matière : 100 % coton", "Tailles : S, M ou L", "Coloris : carreaux gris ou verts"], "animaux-chats"),
  "AD6EC61B-4F57-4274-AF60-5ABF1D49EDEC": { reject: DOUBLON },
  "6977E714-7150-43BF-8E9A-E920B7744FE2": t("Tapis de fouille rond en polaire, 45 cm", "Tapis de reniflage à cacher les friandises, en plusieurs modèles.", "Ce tapis rond en polaire invite votre chien à chercher ses friandises avec son flair, un exercice qui l'occupe et l'apaise.", ["Matière : polaire", "Diamètre : 45 cm", "Plusieurs modèles au choix"]),

  // Randonnée et camping
  "1760540891946688512": t("Lanterne de camping rechargeable avec guirlande de 10 m", "Lanterne 4000 mAh à lumière blanche chaude, avec guirlande lumineuse.", "Cette lanterne éclaire la tente ou la table de camping, et sa guirlande de 10 m crée une ambiance chaleureuse autour du campement.", ["Batterie : 4000 mAh, recharge environ 4 h", "Autonomie : 11 à 22 h", "Guirlande : 10 m", "Lumière : blanc chaud"]),
  "1549656990727811072": { reject: PRIX },
  "2412120628111607400": t("Lanterne de camping télescopique pliable", "Lampe de 25 cm à pied télescopique, pour la tente ou la table.", "Cette lanterne se déplie et se règle en hauteur pour éclairer la table de camping, puis se replie pour voyager léger.", ["Hauteur : 25 cm, diamètre 4 cm", "LED 2835", "Pied télescopique et pliable"]),
  "1792233311050403840": { reject: PRIX },
  "2611301121001619500": { reject: "produit d'une marque tierce" },
  "1490591989475971072": { reject: "données CJ incohérentes (capacité de batterie et poids)" },
  "2611040853081636500": { reject: "appareil intégrant un récepteur radio : conformité CE (directive RED) non attestée" },

  // Hamacs
  "1419216528078934016": { reject: PRIX },
  "FEF6EE4A-F65B-45D1-862B-98EC21F1EE88": t("Hamac de camping avec moustiquaire", "Hamac en nylon de 290 × 140 cm, charge 200 kg, en 4 coloris.", "Sa moustiquaire intégrée vous protège des insectes pour la sieste ou la nuit en forêt.", ["Matière : nylon", "Dimensions : 290 × 140 cm", "Charge maximale : 200 kg", "Sans support (à suspendre entre deux arbres)", "Coloris : vert armée, vert foncé, bleu ou noir"]),
  "1385466607245070336": t("Hamac double à moustiquaire à ouverture rapide", "Hamac pop-up avec sangles d'arbre et mousquetons, en 2 coloris.", "Ce hamac double se monte en quelques instants grâce à sa moustiquaire à ouverture automatique : il suffit de l'accrocher entre deux arbres.", ["Sangles d'arbre épaisses et mousquetons inclus", "Moustiquaire intégrée", "Coloris : noir-orange ou vert armée-orange"]),
  "2511020824171609900": t("Hamac imprimé en toile parachute", "Hamac bohème de 260 × 140 cm, charge 200 kg, en jaune ou bleu.", "Léger et coloré, ce hamac en toile parachute s'installe au jardin, au parc ou en camping pour une pause détente.", ["Matière : polyester (toile parachute)", "Dimensions : 260 × 140 cm", "Charge maximale : 200 kg", "Motif : bohème jaune ou bleu"]),
  "7472815B-4521-4710-B307-F028FFEDE371": t("Hamac matelassé chaud pour le camping", "Hamac en nylon 320D garni de coton, 230 × 110 cm, en 5 coloris.", "Ce hamac garni garde la chaleur pour les nuits fraîches en plein air.", ["Matière : nylon 320D, garnissage coton TC", "Dimensions : 230 × 110 cm", "Housse de transport : 30,5 × 16 cm", "Coloris : orange, bordeaux, vert armée, bleu foncé ou bleu ciel"]),
  "1428684919407775744": t("Sous-couverture isolante pour hamac", "Couverture thermique légère qui se fixe sous le hamac, en 5 coloris.", "Placée sous le hamac, cette couverture isolante limite la perte de chaleur par le dessous pour dormir au chaud en saison froide.", ["Matière légère et douce", "Se fixe sous le hamac", "Coloris : bleu ciel, vert armée, orange, bleu foncé ou bordeaux"]),
  "1384388984892952576": t("Hamac ultraléger simple ou double", "Hamac en pongé 340T anti-déchirure, charge 180 kg, cordes et mousquetons inclus.", "Ultraléger, ce hamac se glisse dans un sac à dos pour la randonnée, le voyage ou le jardin.", ["Matière : pongé 340T anti-déchirure", "Charge maximale : 180 kg", "Accessoires : 2 cordes de sécurité, 2 mousquetons", "Modèles : simple ou double", "Coloris : orange, gris ou bleu"]),
  "1435771073957335040": { reject: PRIX },
  "1392015048343425024": { reject: DOUBLON },

  // Cyclisme
  "1771836779302236160": { reject: INFO },
  "BF588C35-D14B-4256-9ED5-72C05AAF29DF": t("Pédales de VTT à roulements en aluminium", "Pédales plates ultralégères à plaque antidérapante amovible, en 4 coloris.", "Ces pédales plates offrent un bon appui et une adhérence sûre pour le VTT comme pour la route.", ["Dimensions : environ 12,5 × 10,5 × 1,5 cm", "Matières : corps en alliage d'aluminium, axe en acier chrome-molybdène", "Plaque antidérapante amovible", "Coloris : bleu, rouge, argent ou noir"]),
  "1407240800382881792": { reject: "éclairage de véhicule motorisé non homologué" },
  "1416939876569452544": t("Feu arrière de vélo à détection de freinage", "Feu arrière en aluminium qui s'intensifie au freinage, 16 × 6,5 × 4 cm.", "Ce feu arrière détecte le ralentissement de votre vélo et s'intensifie au freinage pour mieux vous signaler aux autres usagers.", ["Matière : alliage d'aluminium", "Dimensions : 16 × 6,5 × 4 cm", "Détection du freinage", "Coloris : noir"]),
  "1369181358492094464": { reject: "puissance lumineuse annoncée irréaliste" },
  "2608040311411601100": { reject: INFO },
  "98D522A5-BB07-400F-B8EE-9C234C0F1D06": t("Pneu de VTT pliable ultraléger", "Pneu tringle souple 26 × 2,1 ou 27,5 × 2,2, 60 TPI.", "Ce pneu pliable allège votre VTT et se range facilement en pneu de secours.", ["Modèle : M333", "Tailles : 26 × 2,1 ou 27,5 × 2,2 pouces", "Pression : 35 à 65 PSI", "Carcasse : 60 TPI"]),
  "2509170239091620200": { reject: "casque de vélo (EPI) : marquage CE (EN 1078) non attesté par CJ" },

  // Mobilier et accessoires
  "1601128328004644864": { reject: PRIX },
  "104D5D16-CC7E-47BA-9B8E-D0BB9A137FBA": t("Support de câble pour souris", "Guide-câble lesté qui évite les accrochages du fil de la souris.", "Ce support maintient le câble de votre souris en hauteur pour des mouvements fluides, sans frottement sur le bureau.", ["Dimensions : 110 × 70 × 115 mm", "Coloris : noir ou multicolore"], "high-tech-accessoires-informatiques"),
  "1411952268575641600": t("Patère adhésive en cuivre, sans perçage", "Crochet mural à coller, charge jusqu'à 10 kg.", "Ce crochet se fixe sans clou ni perçage pour suspendre manteaux, sacs ou serviettes.", ["Matière : cuivre", "Fixation adhésive, sans perçage", "Charge : 5 à 10 kg"]),

  // Gadgets électroniques
  "2512020645501615700": t("Chauffe-mains rechargeable ourson 3600 mAh", "Chaufferette de poche 12 à 14 W en forme d'ourson, en blanc ou jaune.", "Ce chauffe-mains au look mignon diffuse une chaleur douce pour les sorties d'hiver et se recharge en USB.", ["Batterie : 3600 mAh", "Puissance de chauffe : 12 à 14 W", "Entrée : 5 V", "Coloris : blanc ou jaune"]),
  "2610190244081606700": t("Chauffe-mains 5000 mAh avec lampe et batterie de secours", "3 en 1 : chaufferette, lampe de poche et batterie externe USB.", "Ce chauffe-mains réchauffe vos mains, dépanne votre téléphone et éclaire votre chemin pendant les sorties d'hiver.", ["Batterie : 5000 mAh", "Fonctions : chauffe-mains, lampe, batterie externe USB", "Diffusion de la chaleur par plaque d'aluminium", "Plusieurs décors au choix"]),
  "2611100906041630200": t("Bouillotte rechargeable double face au graphène", "Chaufferette sans eau à chauffe rapide, pour mains, ventre ou bas du dos.", "Cette chaufferette rechargeable chauffe des deux côtés grâce à son film au graphène, sans eau à remplir.", ["Chauffe double face", "Sans eau, rechargeable", "Coloris : blanc lune ou rose cerisier"]),
  "D8516CF1-2876-46C3-A29A-E91B29FE26B5": { reject: "appareil chauffant sur secteur : conformité CE (basse tension) non attestée" },
  "C7A495FE-CE87-4C97-905F-54927ECA7FF1": { reject: INFO },
  "1360829041732620288": t("Réveil numérique LED rond", "Réveil lumineux à affichage numérique LED, en blanc ou rose.", "Ce réveil rond à affichage LED se pose sur une table de chevet ou un bureau et se lit facilement de jour comme de nuit.", ["Affichage : LED, chiffres", "Forme : ronde", "Coloris : blanc ou rose, modèles A ou B"]),

  // Bracelets de montre connectée
  "B527AE03-7BF9-4226-9678-435C8D0E10F3": t("Bracelet en cuir pour montre connectée", "Bracelet de remplacement en cuir gaufré, boîtiers de 38 à 44 mm.", BRACELET, ["Matière : cuir", "Tailles de boîtier : 38, 40, 42 ou 44 mm", "Coloris : marron ou noir"]),
  "1699658622399156224": t("Bracelet en métal pour montre connectée", "Bracelet de remplacement en métal, boîtiers de 38 à 49 mm.", BRACELET, ["Matière : métal", "Tailles de boîtier : 38/40/41 mm ou 42/44/45/49 mm", "Coloris : noir, gris titane ou argent"]),
  "95069C90-8808-4EB5-9846-3F7C56CD987B": t("Bracelet en métal serti de strass pour montre connectée", "Bracelet bijou de remplacement, boîtiers de 38 à 44 mm.", BRACELET, ["Matière : métal, strass", "Tailles de boîtier : 38/40 mm ou 42/44 mm", "Coloris : argent, or rose ou noir"]),
  "1411156974942425088": { reject: DOUBLON },
  "1542089430373249024": { reject: DOUBLON },
  "1451476429274484736": { reject: "accessoire dédié à une marque tierce" },
  "1595624522957467648": { reject: DOUBLON },
  "2407240306021608200": { reject: INFO },
  "1541966519561891840": t("Bracelet léger en résine pour montre connectée", "Bracelet de remplacement à maillons ovales en résine, boîtiers de 38 à 44 mm.", BRACELET, ["Matière : résine", "Tailles de boîtier : 38/40 mm ou 42/44 mm", "Coloris : ambre, blanc nacré, bleu océan, écaille de tortue, violet clair, rose…"]),
  "1528562620859691008": t("Bracelet acier et céramique pour montre connectée", "Bracelet de remplacement à maillons acier et céramique, en 4 finitions.", BRACELET, ["Matières : acier et céramique", "Finitions : céramique blanche ou noire, maillons dorés ou or rose"]),

  // Accessoires cheveux
  "9350BB59-0F75-4C92-90A6-DE2A7D4D0353": t("Boucleur sans fil rechargeable", "Fer à boucler sur batterie 2200 mAh, 22 W, en rose ou blanc.", "Ce boucleur sans fil se glisse dans un sac pour retoucher vos boucles n'importe où, sans prise électrique.", ["Puissance : 22 W", "Batterie : 2200 mAh, recharge USB", "Coque isolante résistante", "Coloris : rose ou blanc"]),
};
