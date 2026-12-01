import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const EMS = "masseur à impulsions (électrostimulation) : hors catalogue";
const ALLEGATIONS = "allégations esthétiques ou thérapeutiques non étayées";
const MARQUE = "produit de marque tierce, authenticité non garantie";
const DOUBLON = "doublon d'un article déjà retenu";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

/** Lot 8 : transport animaux, voyage, outillage, lampes, atelier (données CJ relues le 01/12/2026). */
export const B008: Record<string, CjText> = {
  // Animaux : transport
  "498EFFB7-D68E-458A-B89B-84150F5CA49B": t("Sac à dos de transport extensible pour chat et petit chien", "Sac aéré dont le dos s'agrandit pour laisser votre animal s'allonger.", "Ce sac à dos de transport s'agrandit à l'arrière pour offrir plus d'espace et d'air à votre animal pendant les trajets ou les pauses, ce qui l'aide à rester calme.", ["Dos extensible", "Parois aérées", "Tailles : M ou L", "Coloris : gris, vert lac ou noir"]),
  "2610070401061612300": t("Sac à dos de transport pour chien", "Sac de randonnée pour chien en polyester, tailles S à XL.", "Ce sac à dos permet d'emmener votre chien en balade, en transport ou en voyage, en gardant les mains libres.", ["Matière : polyester", "Tailles : S, M, L ou XL", "Coloris : noir"]),

  // Bien-être
  "CE03C07D-8FD7-41A6-92A5-2EBDE088149A": { reject: EMS },
  "655F0EA3-E3BE-4999-A4A7-48E4494942A2": { reject: ALLEGATIONS },
  "2509080325151604400": { reject: EMS },
  "61D1F787-B376-4944-B4E3-4A6594427566": { reject: ALLEGATIONS },
  "1532260669935071232": { reject: EMS },

  // Voyage
  "80FC5A38-AC63-45E1-A28A-B56CA497DD36": t("Coussin de voyage gonflable en U", "Oreiller cervical qui se gonfle en quelques souffles et se range dans la poche.", "Ce coussin en U soutient la nuque pendant les trajets en avion, en train ou en voiture. Dégonflé, il prend très peu de place.", ["Garnissage : air", "Forme en U", "Coloris : bleu, gris cendré, bleu-gris, noir ou jaune"]),
  "F069D5BB-6B6F-4ADB-8806-161C7B9C330B": t("Coussin de voyage en mousse à mémoire de forme avec capuche", "Oreiller ergonomique pour les longs vols, capuche amovible pour s'isoler.", "Pensé pour les longs voyages, ce coussin en mousse à mémoire de forme épouse la nuque. Sa capuche amovible aide à s'isoler de la lumière pour dormir.", ["Garnissage : mousse à mémoire de forme", "Capuche amovible"]),
  "379C1538-12AF-44DD-BB0E-EB5A60352A62": { reject: PRIX },
  "7C02E242-22C4-4109-BC2B-61180F86C060": t("Oreiller gonflable de voyage et de camping", "Oreiller compact à valve, avec housse selon le modèle.", "Cet oreiller gonflable se glisse dans un sac et offre un appui confortable en voyage comme au camping.", ["Gonflable, valve à air", "Housse incluse selon le modèle", "Coloris : bleu paon, orange vif ou vert"]),
  "1725423478670635008": t("Coussin cervical en U en mousse à mémoire de forme", "Oreiller de voyage en 2 tailles selon le tour de cou, gris ou rose.", "Ce coussin en U en mousse à mémoire de forme maintient la tête pendant les trajets et les siestes.", ["Garnissage : mousse à mémoire de forme", "Taille M : tour de cou 33 à 38 cm ; taille L : 38 à 45 cm", "Coloris : gris ou rose"]),
  "2603230625311612500": { reject: DOUBLON },
  "48E621A9-21AB-489F-8A6A-A74CE89BF771": { reject: PRIX },
  "1641418178737737728": t("Oreiller de camping gonflable 12 cm", "Oreiller léger de 180 g en tissu doux, pour la tente ou le bivouac.", "Cet oreiller gonflable léger et compact améliore le confort des nuits en tente ou en bivouac.", ["Dessus : lycra et coton lavé ; dessous : polyester", "Vessie TPU", "Épaisseur : 12 cm, poids : 180 g", "Coloris : noir, gris foncé, vert ou orange (avec gris)"], "sport-randonnee-et-camping"),
  "1614055857308839936": t("Coussin de voyage torsadable multi-positions", "Coussin souple de 85 g qui se tord dans toutes les formes.", "Ce coussin flexible se tord et se plie pour soutenir la nuque, le dos ou le bras, en voyage comme au bureau.", ["Matière : tissu", "Poids : environ 85 g", "Se modèle selon la position souhaitée"]),
  "2407190637381611700": t("Oreiller gonflable de repos pour longs trajets", "Coussin gonflable 30 × 35 × 50 cm pour dormir penché vers l'avant, avec pochette.", "Ce grand oreiller gonflable se pose sur les genoux ou la tablette pour dormir penché vers l'avant pendant les longs trajets.", ["Dimensions gonflé : 30 × 35 × 50 cm", "Pochette de rangement incluse", "Coloris : gris, bleu ou noir"]),
  "1432531363285831680": { reject: PRIX },
  "2603060812591627300": t("Écharpe coussin de voyage avec massage", "Coussin tour de cou en polaire corail avec fonction massage, à piles.", "Cette écharpe-coussin en polaire douce soutient la nuque et intègre une fonction massage par vibrations.", ["Tissu : polaire corail", "Matières : polyester, nylon", "Alimentation : 5 piles AA (non fournies)", "Coloris : beige, bleu ciel, gris foncé ou gris clair"]),
  "1646079157757030400": t("Coussin de voyage avec maintien du menton et masque", "Coussin en flanelle qui maintient la tête, livré avec un masque de nuit.", "Ce coussin en flanelle maintient la tête et le menton pour éviter qu'elle ne bascule pendant la sieste en voiture ou en avion. Un masque de nuit l'accompagne.", ["Matière : flanelle", "Contenu : coussin et masque de nuit", "Coloris : gris ou marron"]),
  "2608120333041618600": { reject: "informations CJ insuffisantes sur le fonctionnement du traceur" },

  // Outillage à main
  "1428272592699133952": t("Coffret de 24 tournevis et embouts", "Set en acier inoxydable : cruciforme, plat, Torx, hexagonal, étoile.", "Ce coffret réunit les empreintes les plus courantes pour le bricolage et l'entretien à la maison.", ["24 pièces", "Matière : acier inoxydable", "Empreintes : cruciforme, plate, Torx, hexagonale, étoile", "Système métrique"]),
  "2409290528061614500": t("Coffret tournevis de précision 145 en 1", "Embouts aimantés en acier chrome-vanadium, pour l'électronique et les petites réparations.", "Avec ses 145 pièces, ce coffret couvre les petites réparations d'appareils électroniques, de lunettes, de jouets ou de montres.", ["145 pièces", "Embouts et tige : acier chrome-vanadium (Cr-V)", "Embouts aimantés", "Poids : 720 g"]),
  "1774257336983490560": t("Tournevis électrique rechargeable", "Visseuse compacte 5,18 W pour embouts de 6,35 mm, idéale pour le montage de meubles.", "Ce tournevis électrique rechargeable visse et dévisse sans effort pour le montage de meubles ou les petits travaux.", ["Puissance : 5,18 W", "Couple : 1,8 N·m", "Embouts : 6,35 mm (1/4 de pouce)", "Rechargeable"]),
  "1591324877552889856": t("Tournevis à cliquet avec 30 embouts", "Set combiné à manche en aluminium et cliquet réversible.", "Le mécanisme à cliquet de ce tournevis permet de visser sans relâcher la prise, et ses 30 pièces couvrent la plupart des usages.", ["30 pièces", "Manche en alliage d'aluminium", "Cliquet réversible"]),
  "FFBDE9AD-6800-437A-A9BA-09D856B82F99": t("Trousse de tournevis multifonction 60 en 1", "Set de précision avec outils d'ouverture, rangé dans une trousse en tissu.", "Cette trousse réunit tournevis, embouts et outils d'ouverture pour réparer téléphones, ordinateurs et petits appareils.", ["Contenu : set 60 en 1, 5 spatules en plastique, 2 médiators d'ouverture…", "Trousse en tissu : 250 × 130 × 50 mm", "Poids : 685 g", "Coloris : orange, jaune, bleu, noir ou vert"]),
  "2512141031041627600": t("Visseuse sans fil avec coffret d'embouts", "Visseuse rechargeable 5 W, batterie 2 Ah, mandrin 10 mm.", "Cette visseuse sans fil livrée en coffret accompagne les travaux de la maison : montage, fixation, petites réparations.", ["Puissance : 5 W", "Batterie : 2 Ah", "Mandrin : 10 mm", "2 modèles de coffret"]),
  "1389775775011573760": { reject: MARQUE },
  "1447121540524150784": { reject: "poids et prix incohérents pour un set de 8 petits tournevis" },
  "82E0FF4C-4CC3-4A13-B1CA-7319EB9CD0EB": { reject: DOUBLON },
  "2601070758251614700": t("Coffret de tournevis de précision 152 en 1", "Set complet dans une boîte en alliage, pour l'électronique et les petites réparations.", "Ce coffret de 152 pièces rangé dans une boîte en alliage couvre les réparations de précision : téléphones, consoles, ordinateurs, lunettes.", ["152 pièces", "Boîte de rangement en alliage", "Coloris : noir et rouge, noir et bleu, noir et gris, noir, noir et vert"]),
  "1631913478820737024": t("Tournevis à cliquet avec embouts Torx, plats et cruciformes", "Set combiné en acier chrome-vanadium pour la maison.", "Ce set à cliquet réunit les principales empreintes pour le bricolage domestique.", ["Matière : acier chrome-vanadium", "Empreintes : plate, cruciforme, Torx (dont T20)", "Cliquet"]),
  "2406120703151627800": t("Coffret de tournevis de précision en acier S2", "Embouts Cr-V phosphatés noirs, manche TPR antidérapant.", "Ce coffret de précision allie des embouts robustes et un manche confortable pour les réparations minutieuses.", ["Embouts : acier Cr-V, phosphatation noire", "Tige : acier allié S2", "Manche : TPR et PP"]),
  "1580796198074724352": { reject: PRIX },
  "2610150225591602600": { reject: "informations CJ insuffisantes" },

  // Lampes
  "5CAF857B-C6E1-4BE0-9777-E61BB6490E5C": { reject: "ampoules LED de phare automobile : non homologuées pour la route en France" },
  "1592427594593611776": { reject: "pièce de moto (boîtier de phare) : hors catalogue" },
  "2608100539371620500": t("Lampe frontale LED rechargeable longue autonomie", "Frontale pour la pêche, le vélo ou le camping, avec ou sans housse.", "Cette lampe frontale rechargeable éclaire les activités de plein air en gardant les mains libres.", ["Source : LED", "Batterie rechargeable", "Modèles : L28Pro, L28Pro avec housse, ou 580 gris"]),

  // Organisation de l'atelier
  "2605010728181601800": t("Pochette de rangement ultralégère pour outils", "Petite trousse en nylon pour outils, petit matériel ou trousse de secours.", "Cette pochette légère range petits outils, accessoires ou une trousse de premiers secours, dans un sac ou sur un sac à dos.", ["Doublure : nylon", "Ultralégère", "Coloris : noir, marron, gris, vert, camouflage"]),
  "2611230702501605800": t("Sac de rangement pour pelotes et accessoires de tricot", "Grand cabas en polyester pour ranger laine, aiguilles et ouvrages en cours.", "Ce sac de grande contenance garde pelotes, aiguilles et ouvrages réunis et à portée de main.", ["Matière : polyester", "Forme cabas", "Modèles A ou B, en blanc, noir ou vert armée"], "maison-rangement-et-organisation"),
  "7F35FB4D-A4D6-4118-91BC-36B5BC59F36B": { reject: "housse dédiée à un fer à souder de marque" },
  "ACB09611-DABD-4F6A-8342-CF8C3CCC7D2E": t("Sacoche à outils et ordinateur en nylon", "Sacoche bandoulière déperlante avec compartiment ordinateur et poches organisées.", "Cette sacoche en nylon déperlant transporte outils, ordinateur et papiers pour les techniciens et artisans en déplacement.", ["Matière : nylon, déperlant et résistant", "Poches : papiers, téléphone, zippée, ordinateur", "Port épaule ou bandoulière"]),
  "EBE6C98D-784A-49F7-8234-13D5A156942A": t("Sacoche d'électricien à fond rigide", "Sacoche porte-outils en Oxford, charge jusqu'à 10 kg, 20,5 × 16 × 33 cm.", "Cette sacoche d'électricien garde les outils de maintenance rangés et accessibles. Son fond rigide la maintient droite.", ["Matière : tissu Oxford, fond en PE", "Charge : jusqu'à 10 kg", "Dimensions : 20,5 × 16 × 33 cm"]),
  "1382245443622277120": t("Pochette à outils ceinture en Oxford", "Pochette de 13 × 25 cm à porter à la ceinture, fond renforcé.", "Cette pochette se fixe à la ceinture pour garder les outils courants à portée de main.", ["Matière : Oxford 600D déperlant, fond en PVC épais", "Dimensions : 13 × 3 × 25 cm", "Coloris : noir"]),
  "377D398A-CAF5-4A32-9DF0-9D5DB604652D": { reject: "référence à une marque d'arme" },
  "0E4E0CC6-A4FB-49A5-846D-04BC0151B937": t("Kit de barman en inox avec sacoche", "Shaker, doseur, cuillère, passoire et décapsuleur rangés dans une trousse.", "Ce kit réunit les ustensiles pour préparer des cocktails à la maison, rangés dans une sacoche.", ["Matière : acier inoxydable", "Contenu : doseur, cuillère à mélange, décapsuleur, shaker, passoire à glace…", "Sacoche de rangement"], "maison-cuisine-et-accessoires"),
  "1535621041933004800": t("Bretelles porte-outils en Y réglables", "Bretelles croisées en Oxford à 3 clips pour porter une ceinture à outils.", "Ces bretelles en Y répartissent le poids d'une ceinture porte-outils sur les épaules.", ["Matière : Oxford et sangle PP", "3 clips de fixation", "Longueur réglable"]),
  "2508051326361613400": { reject: MARQUE },
  "A87D7D7E-33FE-4399-9240-383E4E6D7BF9": { reject: "hors sujet (sac de mode) et informations insuffisantes" },
  "1679058464473096192": t("Pochette de rangement pliable pour outils de vélo", "Petite trousse de 10 × 15 × 2 cm pour kit de réparation.", "Cette petite pochette range le kit de réparation et les outils du vélo dans une sacoche ou une poche.", ["Matière : polyester", "Dimensions : 10 × 15 × 2 cm", "Coloris : noir ou gris"], "sport-cyclisme-et-mobilite"),
};
