import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const EMS = "masseur à impulsions (électrostimulation) : hors catalogue";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

const montre = (name: string, short: string, specs: string[]): CjText =>
  t(name, short, "Cette montre à quartz associe un mouvement fiable à un style affirmé, pour le quotidien comme pour les occasions.", ["Mouvement : quartz", ...specs]);

/** Lot 13 : chauffe-mains, bien-être, montres, ceintures, sécurité (données CJ relues le 01/12/2026). */
export const B013: Record<string, CjText> = {
  // Chauffe-mains
  "1575489685273718784": { reject: PRIX },
  "2609150537581631500": t("Chauffe-mains rechargeable à élément PTC", "Chaufferette de poche en aluminium, recharge USB 5 V.", "Cette chaufferette rechargeable diffuse une chaleur douce grâce à son élément PTC, pour les sorties d'hiver, le stade ou le bureau.", ["Chauffage : élément PTC", "Matières : ABS et alliage d'aluminium", "Recharge : USB 5 V"]),
  "018A9C1E-2BD7-4759-AFE8-9B0548118C65": { reject: PRIX },
  "1693815704002236416": { reject: PRIX },
  "2511080958491639300": t("Mini chauffe-mains magnétique rechargeable", "Chaufferette compacte 10 W à batterie lithium, coloris noir.", "Ce mini chauffe-mains se recharge en USB et se glisse dans une poche pour garder les mains au chaud.", ["Puissance : 10 W", "Batterie lithium, recharge USB 5 V", "Coque aluminium", "Coloris : noir"]),
  "2510120800511622000": { reject: DOUBLON },
  "2511030544461615700": t("Bouillotte chauffe-mains au graphène rechargeable", "Petite bouillotte électrique douce au toucher, recharge USB.", "Cette petite bouillotte électrique au revêtement doux chauffe grâce à un film de graphène et se recharge en USB, sans eau.", ["Chauffage : graphène, 10 W", "Alimentation : USB 5 V", "Coloris : vert ou beige"]),
  "1681195851194048512": { reject: PRIX },
  "2410140524501607200": { reject: PRIX },
  "2610190659591600700": { reject: DOUBLON },
  "2510120743151603900": t("Chauffe-mains magnétique 2 en 1 rechargeable", "Deux chaufferettes aimantées qui se séparent, une pour chaque main.", "Ce chauffe-mains se sépare en deux parties aimantées pour réchauffer les deux mains à la fois, puis se réassemble pour la recharge.", ["Puissance : 6,8 W", "Matières : ABS, silicone, coque aluminium", "Recharge USB", "Coloris : beige, rose ou vert"]),
  "2610291111051623500": t("Chauffe-mains magnétique à 3 températures", "Chaufferette rechargeable, 6 à 8 h d'autonomie, 3 niveaux de chaleur.", "Ce chauffe-mains aimanté propose trois niveaux de chaleur et tient jusqu'à 8 heures, pour les journées les plus froides.", ["3 réglages de température", "Autonomie : 6 à 8 h", "Batterie intégrée, recharge USB", "Coloris : vert, gris ou noir"]),

  // Bien-être
  "0CA62BBC-AD93-4984-B81E-0D641B823DE4": { reject: EMS },
  "2608271224321635800": t("Tour de cou chauffant avec massage", "Chauffe-nuque 10 W sur batterie, taille unique.", "Ce tour de cou chauffant diffuse une chaleur douce et masse la nuque, sans fil grâce à sa batterie.", ["Chauffage électrique, 10 W", "Alimentation : batterie, 5 V", "Taille unique"]),
  "63FC789A-182F-4475-BADA-DA04DEE141E8": { reject: "allégations raffermissantes non étayées" },
  "1597131043772051456": t("Masseur de nuque à pétrissage avec télécommande", "Masseur rechargeable qui pétrit la nuque et les épaules, entièrement lavable.", "Ce masseur se pose sur la nuque et reproduit un massage par pétrissage. Il se pilote avec une télécommande et se lave entièrement.", ["Massage par pétrissage", "Rechargeable", "Télécommande", "Coloris : blanc, bleu vif ou bleu saphir"]),
  "F827BDF5-1D20-4104-B025-3DADAF84A19C": t("Masseur de nuque chauffant à vibrations", "6 modes, 20 intensités, batterie 600 mAh.", "Ce masseur de nuque associe vibrations et chaleur pour détendre les tensions de la journée.", ["6 modes de massage, 20 niveaux d'intensité", "Chaleur intégrée", "Séance de 30 minutes", "Batterie : 600 mAh, environ 10 jours d'autonomie", "Coloris : blanc"]),
  "26D22AA3-63E3-4A33-82AF-533F69C8B337": { reject: EMS },
  "1535214506861932544": { reject: EMS },
  "1729330682024955904": t("Masseur chauffant pétrissage dos, taille et nuque", "Masseur rechargeable avec pierres chauffantes pour le dos, la taille, le ventre et la nuque.", "Ce masseur polyvalent pétrit et réchauffe le dos, la taille ou la nuque pour un moment de détente.", ["Massage par pétrissage et chaleur", "Rechargeable", "Commande par boutons", "Coloris : blanc"]),
  "2412070629471620300": { reject: "masseur sur secteur : conformité CE non attestée par CJ" },
  "7073C519-A25F-4AC3-98E0-D7E843C72210": { reject: EMS },

  // Montres
  "01979BD4-5630-46F6-B8E5-C4FFD184135F": montre("Montre rétro en bois à quartz", "Montre à aiguilles au boîtier en bois, verre minéral renforcé.", ["Boîtier et finition : bois", "Verre minéral renforcé", "Non étanche", "4 modèles"]),
  "86B54604-F2D5-40D6-B07D-A44206B748C5": montre("Montre à quartz avec calendrier, étanche 30 m", "Montre à aiguilles lumineuses avec calendrier, bracelet maille ou cuir, avec ou sans boîte.", ["Aiguilles luminescentes, calendrier, petits compteurs", "Étanchéité : 30 m", "Épaisseur : 14 mm", "Bracelet : maille milanaise ou cuir, doré, noir ou argent", "Livrée avec ou sans boîte"]),
  "F3AA6F69-050D-4CED-AEDD-973C95195F90": montre("Montre homme à bracelet en bois", "Montre à quartz au bracelet en bois naturel et boucle inox.", ["Bracelet : bois, boucle en acier inoxydable", "Verre minéral renforcé", "Couronne vissée", "Coloris : rouge, jaune ou noir"]),
  "0F84A30C-CB19-4B8D-A352-22906E114677": montre("Montre sport à boussole décorative", "Montre homme à double fuseau horaire (GMT), 4 coloris.", ["Fonction : double fuseau horaire (GMT)", "Boussole décorative", "Épaisseur : 15 mm", "Non étanche", "Coloris : rouge, bleu, noir ou blanc"]),
  "FA1DB2A7-1F5E-4753-BF7B-A2BF7D333429": montre("Montre chronographe sport homme", "Montre à aiguilles avec chronographe et calendrier.", ["Chronographe et calendrier", "Coloris : argent, noir, noir et or, ou bleu"]),
  "7E6C4FC6-9A26-4108-9FDD-988C4F330902": montre("Montre homme style militaire", "Montre à quartz en acier inoxydable, bracelet acier ou cuir.", ["Boîtier : acier inoxydable", "Bracelet : acier ou cuir", "Coloris : blanc, noir ou bleu"]),
  "3652FB87-EA81-4056-BD9C-C90EE231D82A": montre("Montre analogique et digitale lumineuse", "Affichage aiguilles et chiffres, alarme, calendrier, jour et mois.", ["Affichage : aiguilles et numérique", "Fonctions : alarme, calendrier, jour, mois, 24 h, éclairage", "Coloris : bracelet rouge, bleu, marron ou café"]),
  "B238E667-33BE-44F4-A951-09624A8C76C2": montre("Montre carrée à quartz étanche 30 m", "Montre au cadran carré avec indication 24 h.", ["Indication 24 heures", "Étanchéité : 30 m", "Coloris : noir, violet ou rouge"]),
  "8F1E0C81-06FA-4D09-B5D1-00C2688B5BD2": montre("Montre homme bracelet acier inoxydable", "Boîtier en alliage, bracelet acier de 2,4 cm, 5 coloris.", ["Boîtier : alliage", "Bracelet : acier inoxydable, largeur 2,4 cm", "Coloris : bleu, doré, noir clair, blanc ou noir"]),
  "E2AEB4EB-075F-48CA-907A-7B1E1FACCCAE": montre("Montre à quartz étanche 30 m, cadran 41 mm", "Montre fine de 13 mm avec couronne vissée et verre minéral trempé.", ["Étanchéité : 30 m", "Cadran : 41 mm ; épaisseur : 13 mm", "Verre minéral trempé, couronne vissée", "Coloris : noir et argent, café et or, noir, noir et bleu"]),
  "DED526BC-27F8-42E5-B302-325E464DA298": montre("Montre sport homme lumineuse avec calendrier", "Montre à aiguilles luminescentes, calendrier et indication 24 h.", ["Aiguilles luminescentes, calendrier, petits compteurs, indication 24 h", "Coloris : or rose, noir ou argent"]),
  "1397107477690060800": t("Bracelet en cuir grainé pour Apple Watch", "Bracelet interchangeable cuir et microfibre, 38 à 44 mm.", "Ce bracelet en cuir grainé personnalise votre Apple Watch. Sa face intérieure en microfibre reste confortable au poignet.", ["Extérieur : cuir grainé ; intérieur : microfibre", "Tailles de boîtier : 38, 40, 42 ou 44 mm", "Coloris : blanc, vert, orange…", "Montre non fournie"], "mode-montres"),

  // Ceintures
  "17DA69A2-9A01-4A02-A87F-14015199DADB": t("Ceinture homme en cuir, 9 coloris", "Ceinture classique de 105 à 125 cm.", "Cette ceinture en cuir accompagne aussi bien un jean qu'un pantalon de ville.", ["Matière : cuir", "Longueur : 105 à 125 cm", "Coloris : noir, café, vert, blanc, bleu clair, marron, gris, bleu"]),
  "95F0FA2B-ACC4-427E-8FD1-1959BC562040": t("Ceinture longue en daim souple", "Ceinture de 202 cm à nouer ou enrouler, largeur 2,6 cm.", "Cette ceinture en daim très longue s'enroule ou se noue à la taille pour un style bohème.", ["Matière : cuir suédé", "Longueur : 202 cm ; largeur : 2,6 cm", "Boucle : 3,8 × 5,5 cm", "Coloris : noir"]),
  "6109EE8A-EF5D-4368-8F85-90859A12CD69": t("Ceinture homme en cuir de vache embossé", "Ceinture en cuir pleine fleur, café ou noir.", "Cette ceinture en cuir de vache embossé apporte une touche soignée à vos tenues.", ["Matière : cuir de vache pleine fleur, embossé", "Coloris : café ou noir, plusieurs modèles"]),
  "B9E594A8-53F8-4C72-85D0-5E1F959EF9D7": t("Ceinture large femme en cuir de vache", "Ceinture taille de 6,8 cm pour marquer la silhouette.", "Cette ceinture large en cuir de vache souple marque la taille sur une robe, un manteau ou une chemise.", ["Matière : cuir de vache pleine fleur", "Largeur : 6,8 cm", "Coloris : noir, rouge ou marron"]),
  "1530065953898377216": t("Ceinture en simili-cuir pour jean, mixte", "4 styles : trois anneaux, croisée, métal ou boucle argentée.", "Cette ceinture en simili-cuir accompagne les jeans au quotidien, avec quatre styles de boucle au choix.", ["Matière : PU (simili-cuir)", "Mixte", "Modèles : trois anneaux, croisée, métal, boucle argentée simple"]),
  "1477528644309094400": t("Ceinture pochette style Renaissance", "Ceinture en simili-cuir avec pochette, pour costume ou look médiéval.", "Cette ceinture avec pochette au style Renaissance complète un costume médiéval ou une tenue de festival.", ["Matière : simili-cuir", "Mixte", "Coloris : noir ou marron"]),
  "1706606972360994816": t("Ceinture armure large en simili-cuir", "Ceinture épaisse de plus de 4 cm à boucle en alliage, pour costume.", "Cette ceinture large inspirée des armures complète un costume ou une tenue de soirée à thème.", ["Matière : simili-cuir", "Largeur : plus de 4 cm", "Boucle : alliage", "Coloris : noir ou marron"]),
  "EE946A90-D733-4A54-85A6-316167A10662": t("Ceinture homme en cuir à boucle automatique", "Ceinture business de 110 à 130 cm, noir ou café.", "Sa boucle automatique sans trous permet un réglage précis de cette ceinture en cuir.", ["Matière : cuir", "Boucle automatique en alliage", "Longueurs : 110 à 130 cm", "Coloris : noir ou café"]),
  "1420933257259782144": t("Ceinture sans trous en cuir de vache, boucle automatique", "Ceinture noire de 110 à 130 cm à réglage précis.", "Grâce à sa boucle automatique, cette ceinture se règle au cran près sans aucun trou.", ["Matière : cuir de vache (croûte)", "Boucle automatique", "Longueurs : 110 à 130 cm", "Coloris : noir"]),
  "4BEAAC43-9867-40F6-BC92-02A9277F4AAA": { reject: DOUBLON },
  "1C11037A-4EDA-4421-93BB-00AE6D2BBE5C": { reject: PRIX },

  // Sécurité
  "2608110502241600200": { reject: DOUBLON },
  "D3BF5391-5AFB-43F4-83F9-DD8F21B6ADE8": { reject: "efficacité de détection non démontrée" },
  "1851094735361298432": { reject: "traceur GPS/GSM : conformité RED non attestée" },
  "1621745567695122432": { reject: "alarme Wi-Fi : conformité RED non attestée" },
  "EE601502-CD19-4C31-AFD8-A932BD41F895": { reject: "détecteur de séisme : efficacité non démontrée" },
  "6C1FEA47-BB6D-49A6-B0E6-81CE2EB063F1": { reject: "alarme de voiture à installer sur le circuit 12 V : hors catalogue" },
  "1364823227918061568": t("Lampe solaire à détecteur de mouvement avec alarme", "Projecteur LED IP65 à recharge solaire, avec télécommande et sirène.", "Cette lampe solaire s'allume et peut déclencher une alarme dès qu'elle détecte un mouvement, pour sécuriser une entrée, un garage ou un jardin.", ["Recharge solaire", "Détecteur infrarouge de mouvement", "Protection : IP65", "LED 3 W, 3,7 V", "Télécommande"]),
  "2512090105131619600": { reject: DOUBLON },
  "1387661106729848832": t("Alarme antivol à vibrations avec télécommande", "Petite alarme étanche à poser sur un vélo, une porte ou une valise.", "Cette alarme se déclenche dès qu'elle détecte une vibration. Elle s'active et se désactive à distance avec sa télécommande.", ["Boîtier : 93 × 45 × 19 mm", "Télécommande : 70 × 32 × 20 mm", "Étanchéité : IPX4", "Usages : vélo, moto, porte, valise"]),
  "2604300707221605000": { reject: "détecteur de gaz et de CO : certification EN 50291 non attestée par CJ" },
  "2A5F4A64-C2A5-4F7D-B38A-705875EE7777": t("Antivol câble à code pour vélo", "Cadenas à 4 chiffres en acier inoxydable, câble extensible.", "Cet antivol à code à 4 chiffres attache vélo, trottinette ou casque sans clé à emporter.", ["Matière : acier inoxydable, étanche", "Code à 4 chiffres", "Cadenas : 85 × 45 × 30 mm", "Câble : de 12,5 à 165 cm"], "sport-cyclisme-et-mobilite"),

  // Atelier
  "2611120548241620800": { reject: DOUBLON },
  "2609040221211628000": { reject: DOUBLON },
};
