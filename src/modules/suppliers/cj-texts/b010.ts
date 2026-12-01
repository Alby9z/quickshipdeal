import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes";
const INCOHERENT = "informations CJ incohérentes";
const MARQUE = "produit de marque tierce, authenticité non garantie";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

/** Lot 10 : chiens, bijoux, auto, bureau, objets pratiques, pluie (données CJ relues le 01/12/2026). */
export const B010: Record<string, CjText> = {
  // Chiens
  "1556919322533179392": t("Laisse rétractable 5 m avec lampe et distributeur de sacs", "Laisse enrouleur avec lampe intégrée et boîte à sacs, pour les promenades du soir.", "Cette laisse à enrouleur de 5 m intègre une petite lampe pour les sorties nocturnes et un distributeur de sacs pour ramasser derrière votre chien.", ["Matières : ABS, sangle tressée, alliage", "Longueur : 5 m", "Lampe et distributeur de sacs intégrés", "Coloris : blanc"]),
  "1405342293640220672": t("Harnais en dentelle fleurie pour chien et chat", "Harnais léger en polyester avec laisse, tailles S à L.", "Ce harnais délicat à motif fleuri en dentelle convient aux petits chiens comme aux chats, en toute saison.", ["Matière : polyester", "Motif : fleurs, dentelle", "Tailles : S, M ou L", "Coloris : blanc", "Laisse incluse"]),
  "1460094909812969472": t("Harnais lumineux LED rechargeable pour chien", "Harnais à fibre optique 7 couleurs, pour être vu de loin la nuit, tailles S à 2XL.", "Ce harnais s'illumine pour rendre votre chien visible pendant les promenades nocturnes. Il se recharge et se règle à la morphologie de l'animal.", ["Matières : plastique, sangle, fibre optique", "7 couleurs d'éclairage", "Batterie lithium polymère rechargeable", "Réglable, tailles S à 2XL"]),
  "2610301106151634100": { reject: "article pour adultes, hors catalogue" },
  "389797D6-A228-4534-A4DF-493B9F3324B3": { reject: "article pour personnes classé à tort en animaux" },
  "50434994-F7B3-4DAD-AE52-835EED9C3CC2": t("Imperméable à capuche pour chien avec bandes réfléchissantes", "Ciré pour chien avec passage de laisse, tailles S à 3XL.", "Cet imperméable à capuche protège votre chien de la pluie. Ses bandes réfléchissantes le rendent visible et une ouverture laisse passer la laisse.", ["Matière : simili-cuir imperméable", "Bandes réfléchissantes", "Ouverture pour la laisse", "Taille S : tour de poitrine 34 cm, dos 24 cm (chien de 1 à 2 kg) ; taille M : poitrine 41 cm, dos 30 cm ; jusqu'au 3XL"], "animaux-chiens"),

  // Bijoux
  "2410180826301608300": t("Boucles d'oreilles double anneau en argent et moissanite", "Boucles géométriques en argent serties de moissanite 0,16 carat, dorées ou blanches.", "Ces boucles d'oreilles à double anneau en argent sont serties de petites moissanites pour un éclat discret.", ["Matière : argent", "Pierre : moissanite, 0,16 carat", "Coloris : doré ou blanc", "Contenu : 1 paire"]),
  "A18D7999-8B95-45D9-B98C-98836F03F256": { reject: INCOHERENT },
  "1443159730871734272": t("Boucles d'oreilles rétro à pierre facettée", "Pendants plaqués or ou argent, pierre carrée, rectangulaire ou ovale.", "Ces boucles d'oreilles au style rétro mettent en valeur une pierre facettée entourée d'un liseré métallique.", ["Matière : alliage plaqué argent ou or", "Formes : carrée, rectangulaire ou ovale"]),
  "67A6946D-AD5D-41C5-B9EF-52D3DB7D3842": t("Bracelet élastique en nacre", "Bracelet rétro de 16 cm avec breloques cœur, goutte ou cloche.", "Ce bracelet élastique en nacre se glisse au poignet sans fermoir et s'orne de petites breloques.", ["Matière : nacre, argent serti de pierres", "Longueur : 16 cm", "Tailles : S, M ou L"]),
  "939C5A42-4C6C-4536-80B4-056559E54DCB": t("Bracelet éclair en cuivre et cristal", "Bracelet géométrique en forme d'éclair, rose, bleu ou blanc.", "Ce bracelet en cuivre au motif d'éclair, serti de cristaux, ajoute une touche lumineuse à votre poignet.", ["Matière : cuivre, cristaux", "Coloris : rose, bleu océan ou blanc"]),
  "6A4AEFBB-7713-4421-9AD2-F678D628C416": t("Bracelet asymétrique en argent et perles", "Bracelet géométrique au design asymétrique, finition galvanisée.", "Ce bracelet au design asymétrique associe argent et perles pour une allure moderne.", ["Matière : argent, finition galvanisée", "Design géométrique asymétrique"]),
  "2508310130491613800": t("Bracelet minimaliste en argent 925", "Bracelet fin en argent 925, finition dorée ou platine, mixte.", "Ce bracelet épuré en argent 925 se porte seul ou accumulé, au quotidien.", ["Matière : argent 925, finition galvanisée", "Coloris : doré ou platine", "Mixte"]),
  "1752264664525836288": t("Bracelet en argent et aventurine verte", "Chaîne motif bambou de 14,5 cm plus rallonge de 3,5 cm.", "Ce bracelet en argent à maillons façon bambou est orné d'une aventurine verte.", ["Matière : argent, finition or blanc", "Pierre : aventurine verte", "Longueur : 14,5 cm + rallonge de 3,5 cm"]),

  // Accessoires auto
  "763683FD-449B-4519-872F-6FADF3FAD720": { reject: DOUBLON },
  "7C59DE5B-A511-4920-88A8-C808B21476EE": t("Support de téléphone voiture à ventouse pour pare-brise", "Ventouse de 6,3 cm, rotation à 360°, pour téléphones de 5,8 à 8,1 cm de large.", "Ce support se fixe au pare-brise ou au tableau de bord grâce à sa ventouse et pivote à 360° pour orienter l'écran.", ["Ventouse : 6,3 cm de diamètre", "Largeur de téléphone : 5,8 à 8,1 cm", "Rotation : 360°", "Poids : 185 g", "Coloris : noir"]),
  "1439053713678405632": { reject: DOUBLON },
  "2503230628251610900": t("Support de téléphone voiture à serrage automatique solaire", "Support de tableau de bord à pinces électriques, rechargé par panneau solaire.", "Les pinces de ce support se referment automatiquement sur le téléphone. Son panneau solaire alimente le mécanisme.", ["Fixation : tableau de bord, double base", "Serrage électrique automatique", "Alimentation solaire", "Coloris : noir"]),
  "1809888855471312896": { reject: INFO },
  "FB5F29DB-B8A6-49A4-84A7-EBD67706C227": { reject: DOUBLON },
  "7002C230-93DD-4746-AEE1-4F170EE38709": t("Support de téléphone voiture magnétique avec charge sans fil", "Support aimanté orientable à 360°, à coller ou à clipser, charge sans fil 5 W.", "Ce support aimanté maintient le téléphone et le recharge sans fil. Il se colle au tableau de bord ou se clipse sur la grille d'aération.", ["Fixation : adhésive ou clip", "Rotation : 360°", "Charge sans fil : sortie 5 V 1 A", "Entrée : 5 V 1,5 A", "Coloris : noir, noir et argent"]),
  "2504181342411619200": t("Support de téléphone voiture à ventouse sous vide", "Support pliable et pivotant, fixation par aspiration, gris ou argent.", "Ce support se fixe par aspiration sous vide et se replie quand vous n'en avez pas besoin.", ["Fixation par ventouse sous vide", "Pliable et rotatif", "Modèles : C6 ou C7, gris sidéral ou argent"]),
  "1680504456196136960": { reject: INFO },
  "8B198BB8-A6D1-4094-A39A-E11737432CBD": t("Support de téléphone voiture à capteur et charge sans fil", "Les bras se referment automatiquement à l'approche du téléphone, qui se recharge sans fil.", "Ce support détecte le téléphone et referme ses bras automatiquement, tout en le rechargeant sans fil.", ["Matières : PC et ABS", "Dimensions : 125 × 78 × 90 mm", "Fermeture automatique par capteur", "Charge sans fil", "Coloris : doré ou argent"]),
  "1490148695008743424": t("Boîte de rangement pliable transparente", "Caisse pliable de style japonais pour la voiture, le placard ou les étagères.", "Cette boîte se déplie en un instant pour ranger et se replie à plat quand elle ne sert plus.", ["Matière : plastique", "Pliable", "Coloris : gris-vert, transparent et kaki, gris clair, gris clair imprimé"], "maison-rangement-et-organisation"),
  "1835544431173718016": t("Organisateur de coffre pliable multipoche", "Grand rangement en Oxford 1680D avec fond rigide, pour un coffre bien tenu.", "Cet organisateur de coffre range courses, outils et équipement grâce à ses compartiments. Il se replie quand il ne sert pas.", ["Matière : polyester Oxford 1680D", "Fond rigide", "Pliable", "Plusieurs poches"]),
  "06E60DCD-662B-4507-A5A7-94DA122F7534": t("Range-monnaie pour interstice de siège auto", "Boîte qui se glisse entre le siège et la console, avec ou sans charge sans fil.", "Ce rangement comble l'espace entre le siège et la console pour garder pièces, cartes et téléphone à portée de main. Certains modèles intègrent une charge sans fil.", ["Matière : ABS", "Universel", "Modèles : simple ou avec charge sans fil USB", "Coloris : marron, orange, beige ou noir"]),

  // Bureau et papeterie
  "B46297BB-C440-46B0-B588-75F814FB76A2": { reject: PRIX },
  "1383953683611521024": t("Carnet de croquis en cuir de vache fait main", "Carnet rétro à couverture en cuir, idéal pour le dessin, le journal ou à offrir.", "Ce carnet à couverture en cuir de vache est assemblé à la main. Le cuir, matière naturelle, se patine avec le temps.", ["Couverture : cuir de vache", "Fabrication artisanale", "Finitions : cuir vieilli ou gravé, format horizontal ou vertical"]),
  "1381428363759063040": t("Support ventilé en bois pour ordinateur portable", "Support en bouleau ou noyer avec ventilateur pour refroidir l'ordinateur.", "Ce support en bois surélève l'ordinateur portable et le refroidit grâce à son ventilateur intégré.", ["Matière : bois", "Ventilateur intégré", "Compatibilité : ordinateurs portables et ultrabooks", "Finitions : bouleau ou noyer"], "high-tech-accessoires-informatiques"),
  "70DD4F5D-1EF8-4794-99C1-DF9F2BDC409E": t("Carnet en cuir de vache texturé", "Carnet de 115 × 143 mm à couverture en cuir grainé.", "Ce carnet à couverture en cuir de vache texturé accompagne vos notes et rendez-vous.", ["Couverture : cuir de vache", "Dimensions : 115 × 143 × 20 mm", "Coloris : orange ou gris"]),
  "964C96E5-5F47-410E-A1E0-C713D8F60B78": t("Housse pour ordinateur portable de 11 à 15,4 pouces", "Pochette fine de 6 mm qui protège l'ordinateur des rayures.", "Cette housse fine protège l'ordinateur portable des rayures dans un sac ou un cartable.", ["Épaisseur : 6 mm", "Tailles : 11-12, 13 ou 14-15,4 pouces", "Coloris : gris foncé, gris clair, vert ou rose"], "high-tech-accessoires-informatiques"),
  "74C9EA87-F9B2-4726-8772-B9FFD9B54747": t("Support d'ordinateur portable plat à 7 inclinaisons", "Support en plastique technique de 283 × 278 mm, très fin.", "Ce support fin incline le clavier et l'écran selon 7 positions pour travailler plus confortablement.", ["Matière : plastique technique", "Dimensions : 283 × 278 × 22 mm", "7 angles réglables", "Plusieurs coloris"], "high-tech-accessoires-informatiques"),
  "12525468-19A7-423C-A4A0-E6D9AA68987F": t("Refroidisseur à clipser pour ordinateur portable", "Ventilateur USB 5 V de 1 900 à 2 600 tr/min, 28 à 38 dB.", "Ce refroidisseur se fixe contre l'ordinateur portable et aspire l'air chaud pour limiter la surchauffe pendant les jeux ou le travail intensif.", ["Alimentation : 5 V par USB", "Vitesse : 1 900 à 2 600 tr/min", "Bruit : 28 à 38 dB(A)", "Coloris : noir, avec ou sans support"], "high-tech-accessoires-informatiques"),
  "1563412888755384320": { reject: "pièce détachée (carte mère) hors catalogue" },
  "C7103061-4747-4ABE-8241-057ED31EAFD1": { reject: DOUBLON },
  "9A603222-3622-4BC8-9860-6D781D0DD078": { reject: MARQUE },
  "CD8646DE-3E2E-4A79-9482-311991EFDD89": t("Coussin support pour ordinateur portable", "Coussin de 32 × 32 × 14 cm pour travailler sur les genoux.", "Ce coussin se pose sur les genoux pour stabiliser l'ordinateur portable et travailler confortablement depuis le canapé.", ["Matière : tissu", "Dimensions : 32 × 32 × 14 cm"]),
  "877DDCAC-E99D-4615-A663-AF9AFB8B592B": { reject: INCOHERENT },
  "C937CB54-9857-4E94-9AA6-A6E0DAF31BDF": { reject: DOUBLON },

  // Objets pratiques
  "2605130901091614900": t("Porte-clés en titane", "Porte-clés robuste et léger de 15 g, finition sablée ou stone wash.", "Ce porte-clés en alliage de titane, léger et résistant, accompagne vos clés au quotidien.", ["Matière : alliage de titane", "Poids : 15 g", "Finitions : sablée ou stone wash"]),
  "2608270033121625200": { reject: "appareil sur secteur avec prises non européennes selon le modèle" },
  "2119895422911692801": t("Support de téléphone et tablette en acier", "Support pliant en acier galvanisé pour poser téléphone ou tablette.", "Ce support en acier galvanisé maintient téléphone ou tablette pour regarder une vidéo ou suivre une recette.", ["Matière : acier galvanisé", "Compatible téléphones et tablettes", "Poids : 78 g"]),
  "2504200930421609100": { reject: "piège à rongeurs électrique haute tension : sécurité et bien-être animal" },
  "2408190159101618800": { reject: "masseur à impulsions (électrostimulation) : hors catalogue" },
  "1412721917307260928": { reject: INFO },
  "2609170443371622900": { reject: INFO },
  "2605210138551631700": { reject: "allégation de désinfection non étayée" },
  "1605839187129937920": { reject: "article d'autodéfense (couteau d'entraînement) hors catalogue" },
  "2605150343431617500": t("Douche portable électrique pour le camping", "Pompe de douche avec pomme orientable et pression réglable, pour le camping ou le van.", "Plongez la pompe dans un seau ou un bidon : cette douche portable délivre un jet en pluie à pression réglable, pratique en camping.", ["Matière : ABS", "Jet pluie, pression réglable, rotation multi-angles", "Fonctionnement silencieux", "Coloris : noir et orange, ou noir et vert"], "sport-randonnee-et-camping"),
  "1528237234384809984": t("Pilulier de poche élégant", "Petite boîte étanche, avec ou sans miroir, en 4 coloris.", "Ce petit pilulier élégant se glisse dans un sac pour garder ses comprimés à portée de main.", ["Fermeture étanche", "Avec ou sans miroir", "Coloris : blanc, bordeaux, argent ou or champagne"]),
  "1657249758425128960": t("Sac cabas réutilisable « Iris » de Van Gogh", "Tote bag de 35 × 40 cm, charge jusqu'à 20 kg, en 3 tailles.", "Ce sac de courses réutilisable reprend les célèbres Iris de Van Gogh et supporte jusqu'à 20 kg.", ["Matière : toile tissée", "Dimensions : 35 × 40 cm (format M)", "Charge maximale : 20 kg", "Tailles : petite, moyenne ou grande"]),
  "2512280107541602500": { reject: PRIX },

  // Parapluies et protection
  "1AE1F8A8-6CF3-4552-ACC9-1C56DA513F1D": t("Parapluie pliant transparent à motifs", "Parapluie 3 plis, rayon de 48 à 53 cm, ouverture manuelle ou automatique.", "Ce parapluie pliant transparent laisse voir le ciel et se range dans un sac.", ["Structure : acier", "Toile : plastique transparent", "Rayon : 48 à 53 cm", "Modèles : automatique blanc, fleurs d'été, marguerites, fleurs de cerisier"]),
  "DA624ABB-FAAF-456A-A892-9E41BA000156": { reject: PRIX },
  "1556530506802671616": t("Mini parapluie plat 5 plis pluie et soleil", "Parapluie de poche ultra-compact, revêtement anti-UV, 100 g.", "Plié en cinq, ce mini parapluie tient dans une poche ou une pochette et protège de la pluie comme du soleil.", ["Baleines : alliage", "Revêtement vinyle", "Poids : environ 100 g", "Coloris : fleurs blanches, motifs bleu foncé ou bleu clair, fleurs roses, bleu clair"]),
  "C60C4C50-8F59-4970-86B9-880F2E230D98": t("Poncho de pluie pour vélo", "Cape imperméable qui couvre le cycliste et le guidon, tailles S à XXL.", "Ce poncho couvre le cycliste et l'avant du vélo pour rouler au sec. Les tailles sont petites : prenez la taille au-dessus en cas de doute.", ["Tailles : S à XXL (taillent petit)", "Coloris : blanc"], "sport-cyclisme-et-mobilite"),
  "2608120714451625700": t("Poncho de pluie 3 en 1 léger pour la randonnée", "Cape à capuche en 210T qui sert aussi de tapis de sol ou d'abri.", "Ce poncho léger protège des fortes pluies en randonnée et se transforme en tapis de sol ou en petit abri.", ["Matière : polyester 210T", "Capuche, sans manches", "Coloris : orange, noir ou bleu", "Livré dans sa pochette"]),
  "1465594754787053568": t("Imperméable long à capuche", "Ciré léger d'une pièce en polyester enduit, tailles S à XL.", "Cet imperméable long à capuche protège de la pluie en ville comme en randonnée.", ["Tissu : polyester, enduction PU", "Épaisseur : 0,2 mm", "Tailles : S à XL", "Coloris : jaune, noir ou gris"]),
  "1381850644280905728": { reject: "article pour enfants (univers enfants non ouvert)" },
};
