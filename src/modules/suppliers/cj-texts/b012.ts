import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes";
const CONNECTE = "distributeur connecté (Wi-Fi ou caméra) avec adaptateur secteur : conformité CE (RED, basse tension) non attestée";
const SECTEUR = "appareil livré avec adaptateur secteur : conformité CE non attestée par CJ";
const ALLEGATIONS = "allégations esthétiques ou thérapeutiques non étayées";
const MARQUE = "produit de marque tierce, authenticité non garantie";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

/** Lot 12 : alimentation et transport animaux, kalimbas, rangement, soin (données CJ relues le 01/12/2026). */
export const B012: Record<string, CjText> = {
  // Alimentation animaux
  "1577280697948188672": { reject: CONNECTE },
  "03012A14-A4D0-4B54-9340-EE6299693998": { reject: INFO },
  "A1F01BFE-3E56-45D7-8709-6776A19976DB": { reject: CONNECTE },
  "36039E2D-3FF3-4627-B47B-3B2940D2826A": t("Gamelle avec balance intégrée", "Gamelle inox sur balance à écran LCD, pour doser précisément les repas.", "Cette gamelle pèse la nourriture directement dans le bol pour donner à votre animal la juste ration.", ["Dimensions : 190 × 190 × 65 mm ; bol : 130 × 130 × 43 mm", "Matières : coque ABS, bol en acier inoxydable", "Écran LCD, pesée jusqu'à 1 kg", "Coloris : blanc, vert ou rose"]),
  "2507120519371613200": { reject: SECTEUR },
  "2501270624591619400": t("Distributeur de croquettes à pression", "Distributeur mécanique : votre chien appuie pour obtenir quelques croquettes.", "Votre chien ou votre chat appuie sur le levier pour libérer quelques croquettes : un jeu qui ralentit les repas et l'occupe.", ["Matière : plastique", "Fonctionnement mécanique, sans pile", "Pour chiens et chats"]),
  "1561271067040296960": { reject: CONNECTE },
  "6F2046B7-8827-420F-93D6-1F9D99E0B106": t("Distributeur de croquettes programmable", "Distributeur à minuterie pour nourrir votre animal à heure fixe, 3 coloris.", "Ce distributeur libère les repas aux heures programmées, pratique quand vous êtes absent quelques heures.", ["Matière : plastique", "Distribution programmée", "Coloris : rose, noir ou vert clair"]),
  "EE484909-441A-4368-97A1-5C74F27BFEF6": { reject: SECTEUR },
  "CEA3C357-3010-4CDD-9DDD-E93E57DCDFC8": { reject: DOUBLON },
  "1684796930477527040": t("Distributeur automatique 2 repas pour chat", "Distributeur à minuterie à deux compartiments, 242 × 284 × 73 mm.", "Ce distributeur à deux compartiments ouvre chaque repas à l'heure programmée, pour nourrir votre chat en votre absence.", ["Matière : plastique", "2 compartiments repas", "Dimensions : 242 × 284 × 73 mm", "Coloris : gris clair"]),
  "2510290332511605300": t("Support surélevé pour distributeur de croquettes", "Rehausse en PP avec tiroir, pour placer gamelle ou distributeur à bonne hauteur.", "Cette rehausse met la gamelle ou le distributeur à une hauteur plus confortable et protège le sol grâce à son plateau.", ["Matière : PP", "Contenu : panneau, patins courts, tapis, tiroir", "Coloris : blanc"]),

  // Transport animaux
  "2602090133161614600": t("Sac de transport pliable pour chat 43 × 34 × 45 cm", "Caisse souple en polyester qui se replie à plat après le voyage.", "Ce sac de transport souple offre un espace confortable pour emmener votre chat chez le vétérinaire ou en voyage, puis se replie à plat.", ["Matière : polyester", "Dimensions : 43 × 34 × 45 cm", "Pliable", "Coloris : beige, bleu-gris, noir, rose, camel ou argent irisé"]),
  "2610140713541616700": t("Sac de transport doublé polaire pour petit animal", "Sac souple et chaud pour les sorties d'hiver, 6 coloris.", "Doublé de polaire, ce sac garde votre petit chien ou votre chat au chaud pendant les sorties d'hiver.", ["Matière : polyester, doublure polaire", "Structure mi-souple", "Coloris : vert, gris, bleu marine, beige, rose ou noir"]),
  "2607210300401614300": t("Panier douillet avec dossier pour chien", "Couchage en polyester de 44 × 37 × 26,5 cm, gris.", "Ce panier avec dossier offre à votre petit chien un appui confortable pour se reposer.", ["Matière : 100 % polyester", "Dimensions : 44 × 37 × 26,5 cm", "Coloris : gris"], "animaux-couchages-et-confort"),
  "2610270233301603700": t("Sac de transport d'hiver pour petit animal", "Sac à main douillet pour transporter un petit chien ou un chat au chaud.", "Ce sac de transport douillet garde votre petit compagnon au chaud et rassuré pendant les déplacements.", ["Matière : tissu", "Structure mi-souple", "2 modèles"]),
  "2610100429511636400": t("Sweat à capuche avec poche de transport pour petit animal", "Sweat ample avec grande poche ventrale pour porter un chaton ou un petit chien.", "Ce sweat ample possède une grande poche ventrale où votre chaton ou votre petit chien peut se blottir contre vous.", ["Matière : 100 % polyester", "Coupe ample", "Tailles : S à 2XL", "Coloris : rose ou noir"]),
  "2603170644101629900": t("Sac de transport pour chat 42 × 19 × 29 cm", "Sac abricot pour les sorties, avec ou sans coussin.", "Ce sac de transport au coloris doux emmène votre chat ou votre petit chien en balade ou chez le vétérinaire.", ["Dimensions : 42 × 19 × 29 cm (taille M)", "Coloris : abricot", "Avec ou sans coussin"]),
  "2609210219061600200": t("Sac bandoulière de transport grande capacité pour chat", "Sac de 47 × 22 × 32 cm avec fond rigide et coussin polaire.", "Ce sac bandoulière spacieux, à fond rigide et coussin polaire, transporte votre chat confortablement.", ["Dimensions : 47 × 22 × 32 cm", "Fond rigide et coussin polaire inclus", "Coloris : beige"]),
  "2605150223541605900": t("Caisse de transport pliable et démontable", "Caisse de transport multifonction en simili-cuir, noire ou kaki.", "Cette caisse de transport se plie et se démonte pour se ranger facilement entre deux voyages.", ["Matière : film simili-cuir", "Pliable et démontable", "Coloris : noir ou kaki"]),
  "1715707764183412736": t("Tablier porte-animal pour chat et petit chien", "Écharpe de portage ventral pour animaux jusqu'à 7,5 kg.", "Ce tablier de portage garde votre petit animal contre vous pendant les sorties, les mains libres.", ["Matière : polyester", "Pour animaux jusqu'à 7,5 kg", "Coloris : blanc ou rose"]),
  "1430102347912187904": t("Attache de ceinture de sécurité pour chien", "Boucle en alliage d'aluminium qui relie le harnais du chien à la ceinture de la voiture.", "Cette attache relie le harnais de votre chien à la boucle de ceinture pour le maintenir pendant les trajets.", ["Matière : alliage d'aluminium", "Coloris : noir", "À utiliser avec un harnais, jamais avec un collier"]),
  "501948BD-D091-4A73-8006-2B6B4CF076BB": t("Ceinture de sécurité réglable pour chien, motifs", "Laisse de voiture extensible à motifs, pour chiens de toutes tailles.", "Cette ceinture réglable attache votre chien à la voiture pour qu'il voyage en sécurité.", ["Réglable et extensible", "Pour petits, moyens et grands chiens", "Nombreux motifs : fleurs, bananes, cactus, totem…", "À utiliser avec un harnais"]),
  "393C6793-C43B-4957-A6C1-65605462309C": { reject: PRIX },

  // Loisirs : kalimbas
  "1611570665830756352": t("Kalimba 17 notes en acrylique transparent", "Piano à pouces cristallin avec housse, plusieurs motifs.", "Ce kalimba transparent en acrylique produit un son cristallin. Livré avec sa housse, il permet de jouer des mélodies dès les premières minutes.", ["17 notes", "Matière : acrylique transparent", "Housse EVA incluse", "Plusieurs motifs"]),
  "70B01447-6D13-416A-8A8F-1BF1972A0BFF": { reject: MARQUE },
  "B66FD75B-5D43-4C48-98E9-765F49089AFB": t("Kalimba 17 notes avec accessoires pour débuter", "Piano à pouces de 13,5 × 18,5 cm avec housse, marteau d'accordage et autocollants de notes.", "Ce kalimba en bois est livré avec tout le nécessaire pour débuter : housse, protège-doigts, autocollants de notes et méthode.", ["17 notes", "Dimensions : 13,5 × 3,5 × 18,5 cm", "Accessoires : housse, protège-doigts, autocollants de notes, livret", "Nombreux décors"]),
  "1611567821371224064": { reject: MARQUE },
  "C0DE4AFC-5ECA-4AF6-ABCA-AC65A81F4940": { reject: DOUBLON },
  "519DE2C3-9A06-4518-ACCE-342F1BA18759": t("Kalimba 17 notes en bois massif", "Piano à pouces portable en érable, acacia, noyer ou palissandre.", "Ce kalimba en bois offre un son chaud et doux, idéal pour débuter la musique ou se détendre.", ["17 notes", "Bois : érable, acacia, noyer ou palissandre selon le modèle", "Formes : carrée, en S ou en coupe"]),

  // Mobilier, rangement, cuisine
  "56037708-F42F-4CDE-883F-40647CB394A5": t("Tabouret pliant de camping en aluminium", "Tabouret léger en Oxford, 2 hauteurs, pour le camping ou la pêche.", "Ce tabouret pliant léger se glisse dans le sac pour s'asseoir partout : camping, pêche, festival.", ["Assise : tissu Oxford ; structure : alliage d'aluminium", "Tailles : 21 × 21 × 22 cm ou 23 × 23 × 27 cm", "Coloris : rouge, bleu ou orange"], "sport-randonnee-et-camping"),
  "2407250703411605900": { reject: DOUBLON },
  "1709452027794821120": t("Siège de douche mural rabattable antidérapant", "Tabouret fixé au mur qui se replie après la douche, blanc ou jaune.", "Ce siège se fixe au mur de la douche pour s'asseoir en toute sécurité, puis se replie pour libérer l'espace.", ["Matière : ABS", "Assise antidérapante", "Rabattable", "Coloris : blanc ou jaune"], "maison-salle-de-bain"),
  "541A5E79-0185-4B41-8442-18F6FDCE4444": { reject: INFO },
  "2603291056271636500": t("Boîte à thé en céramique peinte à la main, coffret cadeau", "Pot à thé décoré à la main, présenté dans une boîte cadeau.", "Cette boîte à thé en céramique, peinte à la main, conserve vos feuilles de thé et fait une belle idée cadeau.", ["Matière : céramique peinte à la main", "Présentée en coffret cadeau", "2 décors"], "maison-cuisine-et-accessoires"),
  "1381908197597646848": t("Boîte à thé en bois de style japonais", "Pot hermétique de 8 cm de diamètre et 12 cm de haut, finition mate.", "Cette boîte à thé en bois au style japonais garde vos thés à l'abri de l'air et de la lumière.", ["Matière : bois, finition mate", "Dimensions : 8 cm de diamètre, 12 cm de haut"], "maison-cuisine-et-accessoires"),
  "1498493370492915712": { reject: PRIX },
  "1394478121360691200": t("Petite boîte à thé en grès doré", "Pot en céramique de 8,4 cm de diamètre, droit ou rond.", "Cette petite boîte à thé en grès rehaussé de dorures conserve une petite quantité de thé ou d'épices.", ["Matière : céramique (grès)", "Diamètre : 8,4 cm", "Formes : droite ou ronde"], "maison-cuisine-et-accessoires"),
  "1498479926582579200": { reject: DOUBLON },
  "1367804468762120192": t("Boîte de rangement pour piles avec testeur", "Organiseur de 35 × 17 × 4 cm pour classer les piles par format.", "Fini les piles en vrac dans le tiroir : cette boîte les range par format et intègre un testeur pour vérifier leur charge.", ["Matière : plastique", "Dimensions : 35 × 17 × 4 cm", "Testeur de piles intégré", "Coloris : noir"], "maison-rangement-et-organisation"),
  "1721425680807759872": { reject: DOUBLON },
  "1379701405740306432": { reject: INFO },
  "1381484242013392896": t("Support d'écran mural télescopique et orientable", "Bras en acier et aluminium pour fixer un écran au mur, rotatif et réglable.", "Ce bras mural libère le bureau en fixant l'écran au mur. Télescopique et rotatif, il se règle selon votre position.", ["Matières : acier laminé à froid, alliage d'aluminium", "Dimensions : 351 × 255 × 79 mm", "Télescopique, rotatif et inclinable", "Fixation murale"], "high-tech-accessoires-informatiques"),

  // Jardin
  "2606280617501625800": t("Pot de fleurs en terre de Yixing", "Pot respirant en argile zisha de 20,5 × 16,5 cm, pour plantes vertes.", "Ce pot en argile zisha de Yixing laisse respirer les racines, idéal pour les plantes vertes et les bonsaïs.", ["Matière : argile zisha de Yixing", "Dimensions : 20,5 × 16,5 × 6,3 cm", "Respirant"]),
  "1461283898091769856": { reject: "gants moto de marque tierce : EPI non attesté" },

  // Soin et hygiène
  "2503220253241615400": { reject: DOUBLON },
  "2602020927051633200": t("Brosse nettoyante visage chauffante en silicone", "Brosse vibrante à 3 vitesses avec fonction chaleur douce.", "Cette brosse en silicone associe vibrations et chaleur douce pour nettoyer le visage en profondeur.", ["Tête en silicone", "3 vitesses, chaleur et vibration", "Dimensions : 17,3 × 8,4 × 4,2 cm", "Coloris : rose, bleu ciel, champagne ou lavande"], "beaute-accessoires-beaute"),
  "1783431706301698048": { reject: ALLEGATIONS },
  "6D1831A9-2A47-4992-8460-74F8ADD6D00B": t("Brosse visage électrique 3 en 1 étanche", "Brosse en silicone rechargeable USB, 3 vitesses.", "Cette brosse 3 en 1 nettoie la peau en douceur et s'utilise sous la douche grâce à son étanchéité.", ["Tête en silicone", "3 vitesses", "Recharge USB", "Étanche", "Dimensions : 20 × 4,5 × 2,8 cm", "Coloris : rose ou bleu"], "beaute-accessoires-beaute"),
  "E2545EE5-264E-4FD8-8835-CF81955D7407": { reject: DOUBLON },
  "14940F78-FE3C-4548-964B-AD1C2F1C1D3F": t("Brosse nettoyante visage compacte rechargeable", "Petite brosse à poils doux et silicone, batterie 400 mAh.", "Compacte, cette brosse nettoyante se glisse dans une trousse de toilette pour un nettoyage doux au quotidien.", ["Dimensions : 6,3 × 6,3 × 7,5 cm", "Batterie : 400 mAh, puissance 1,5 W", "Corps en ABS, tête en poils PBT doux et silicone", "Coloris : rose ou blanc"], "beaute-accessoires-beaute"),
  "2512110125451619200": t("Brosse vapeur pour chat ourson", "Brosse à vapeur d'eau qui capte les poils morts et masse, en forme d'ourson.", "Cette brosse diffuse une fine vapeur d'eau qui capte les poils morts pendant le brossage et limite l'électricité statique.", ["Matière : ABS", "Vapeur d'eau et massage", "Coloris : blanc"], "animaux-toilettage-et-entretien"),
  "C6CC2699-E0B7-4EA6-9E5F-A29261DB1342": { reject: DOUBLON },
  "6B389789-504A-45C5-93DE-F9ECEDDDE545": t("Brosse de bain électrique avec 5 ou 6 têtes", "Brosse exfoliante pour le corps, moteur 15 W et têtes interchangeables.", "Cette brosse de bain électrique exfolie et nettoie le corps, y compris le dos, grâce à ses têtes interchangeables.", ["Moteur : 15 W", "5 ou 6 têtes interchangeables", "Coloris : vert, bleu ou rose"]),
  "1368918647682240512": { reject: "appareil connecté à application : conformité RED non attestée" },
  "2119779586834092033": { reject: "dispositif de retrait de verrues et grains de beauté : usage médical" },
  "2054403124420116481": { reject: ALLEGATIONS },
  "2611100547491602900": { reject: ALLEGATIONS },

  // Bien-être
  "1710131146010398720": { reject: "appareil à lumière pulsée (IPL) : usage réglementé" },
  "B582208A-6001-48F8-B049-940D0E3B40E9": { reject: PRIX },
};
