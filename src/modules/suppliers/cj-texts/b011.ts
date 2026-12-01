import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes";
const HORS_SUJET = "hors sujet pour cette catégorie (résultat de recherche CJ erroné)";
const PROJECTEUR = "vidéoprojecteur sur secteur à résolution native très faible (320 × 240 à 640 × 360) présentée comme HD : fiche trompeuse";
const SECOURS = "trousse contenant des dispositifs médicaux (pansements stériles) : marquage CE non attesté par CJ";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

/** Lot 11 : chiens, toilettage, plein air, téléphones, pluie (données CJ relues le 01/12/2026). */
export const B011: Record<string, CjText> = {
  // Chiens
  "2609030418261621600": { reject: HORS_SUJET },
  "1425401734376853504": { reject: HORS_SUJET },
  "1546751701628235776": { reject: HORS_SUJET },
  "1460506707603099648": t("Harnais de soutien pour chien âgé", "Harnais en nylon avec poignée pour aider un chien âgé ou fatigué à se lever et marcher.", "Ce harnais muni d'une poignée vous permet de soutenir un chien âgé, convalescent ou fatigué dans les escaliers, en voiture ou en promenade.", ["Matière : nylon", "Réglable", "Tailles : S, M, L ou XL", "Coloris : bleu"]),
  "2609300532501626400": { reject: "allégations thérapeutiques (lumière rouge) non étayées" },
  "2412120851261617800": { reject: HORS_SUJET },
  "2607030219321636200": { reject: HORS_SUJET },
  "1443063688952156160": { reject: INFO },

  // Toilettage
  "2606140300531619000": t("Brosse de toilettage pour aspirateur balai", "Accessoire qui aspire les poils pendant le brossage, compatible aspirateurs Dyson V7 à V15.", "Fixée sur un aspirateur balai compatible, cette brosse aspire directement les poils morts pendant le brossage de votre animal, sans en laisser dans la maison.", ["Compatibilité : aspirateurs Dyson V7, V8, V10, V11, V12 et V15", "Matière : plastique", "Coloris : gris plomb", "Accessoire non fabriqué par Dyson"]),
  "1750484327697633280": t("Brosse à picots inox pour chat et chien", "Brosse qui retire les poils morts et masse, pour poils courts ou longs.", "Les picots en acier inoxydable de cette brosse retirent les poils morts tout en massant la peau de votre chat ou de votre chien.", ["Matières : ABS et picots en acier inoxydable", "Pour poils courts et longs", "Lavable"]),
  "1561538210651066368": t("Brosse étrille autonettoyante citrouille", "Brosse à picots qui démêle le sous-poil ; un bouton libère les poils récoltés.", "Cette brosse en forme de citrouille retire le sous-poil et les nœuds en douceur. Un bouton fait tomber les poils récoltés pour la nettoyer en un geste.", ["Picots fins rétractables", "Nettoyage en un bouton", "Pour chiens, chats et lapins"]),
  "1781556786366402560": t("Râteau de toilettage double face pour sous-poil", "Peigne large à deux faces : démêlage et retrait du sous-poil, tailles S ou L.", "Ce râteau double face retire le sous-poil pendant la mue d'un côté et démêle les nœuds de l'autre, pour chiens et chats.", ["Double face : 17 dents pour la mue, face démêlante", "Tailles : S ou L", "Coloris : bleu, vert ou orange"]),
  "2118984274585686017": { reject: INFO },
  "1612712267269812224": t("Kit de toilettage panda pour chat et chien", "Coupe-griffes, peigne de massage et râteau dans un set assorti.", "Ce kit réunit les accessoires essentiels du toilettage de votre animal : coupe-griffes, peigne de massage et râteau à dents souples.", ["Matière : plastique", "Contenu : coupe-griffes, peigne de massage, râteau à dents souples, accessoires", "Motif : panda"]),
  "1499646788603752448": { reject: "sèche-poils sur secteur de marque tierce" },
  "1684500167061819392": t("Gant de toilettage 2 en 1 pour chien et chat", "Gant double face en silicone pour brosser, masser et sécher.", "Ce gant double face brosse et masse votre animal pendant le bain d'un côté et l'aide à sécher de l'autre.", ["Face brosse en silicone souple", "Face séchante", "Coloris : vert ou rose"]),
  "1663502413514416128": t("Brosse de bain moussante pour chien et chat", "Brosse en silicone avec réservoir à shampoing pour un bain plus rapide.", "Remplissez le réservoir de shampoing : cette brosse en silicone le diffuse en mousse pendant que vous massez le pelage.", ["Matière : silicone, résiste à la chaleur, sèche vite", "Réservoir à shampoing intégré"]),
  "2118980190126313473": { reject: "allégation de désinfection UV non étayée et prix trop élevé" },
  "1820768715806756864": { reject: DOUBLON },
  "1695048285893316608": { reject: "allégation de stérilisation UVC non étayée" },

  // Activités extérieures
  "2502250949311627800": t("Trousse de secours tactique vide", "Pochette en polyester 600D à garnir, pour sac à dos ou ceinture.", "Cette pochette robuste se fixe sur un sac à dos ou une ceinture pour y ranger votre propre trousse de premiers secours ou du petit matériel. Livrée vide.", ["Matière : polyester 600D", "Livrée vide", "Coloris : noir, camouflage, kaki, rouge et noir"]),
  "C6DB7BD2-4149-4D8D-B9F3-F5C1155AB296": { reject: INFO },
  "1567058756981239808": { reject: INFO },
  "2611241139521608800": { reject: SECOURS },
  "2607160837111620400": { reject: SECOURS },
  "1388753257270218752": { reject: "arme d'autodéfense (fouet tactique) hors catalogue" },
  "1382153748436094976": { reject: HORS_SUJET },
  "2609030252281624700": { reject: HORS_SUJET },
  "1717081397313155072": { reject: "cosmétiques : responsable européen et conformité non attestés" },
  "1390864319956258816": t("Leurre de pêche à hélice 10 cm", "Leurre de surface de 13,2 g avec hélice, 6 coloris.", "L'hélice de ce leurre de surface crée des remous qui attirent les carnassiers.", ["Longueur : 10 cm", "Poids : 13,2 g", "6 coloris au choix"]),
  "1682735628707962880": t("Leurre stickbait de surface pour la mer, 18 cm", "Leurre crayon de 145 g pour la pêche en mer depuis un bateau.", "Ce grand leurre crayon de surface est conçu pour la pêche des prédateurs en mer.", ["Matière : PVC", "Longueur : 180 mm", "Poids : 145 g", "10 coloris"]),
  "1F26FA61-235F-4830-ACF6-C80E62A1E133": { reject: "coloris aléatoire et marque tierce" },
  "1723274589351976960": t("Moulinet de pêche taille 2000 à frein magnétique", "Moulinet pour gaucher ou droitier, gris ou jaune.", "Ce moulinet taille 2000 à frein magnétique convient à la pêche au leurre en eau douce comme en bord de mer.", ["Taille : 2000", "Frein magnétique", "Modèles : droitier gris, droitier jaune ou gaucher jaune"]),

  // Accessoires téléphones
  "DA624ABB-FAAF-456A-A892-9E41BA000156": { reject: PRIX },
  "DA485FC6-EAF5-4CD3-9E82-57A7A947DC7D": t("Support de téléphone moto en aluminium", "Support robuste à vis renforcées, rotation 360° et patins amortisseurs.", "Ce support en alliage d'aluminium se fixe au guidon de la moto ou du vélo et maintient le téléphone pour suivre le GPS.", ["Matière : alliage d'aluminium", "Rotation : 360°", "Patins amortisseurs", "Coloris : argent, doré, noir ou titane"]),
  "1381455594795438080": { reject: DOUBLON },
  "B1E94516-231C-4B29-AE05-AEAB1AADF1E0": t("Support de bureau pliable pour téléphone et tablette", "Support réglable pour appareils de 4 à 10 pouces.", "Ce support pliable tient votre téléphone, votre tablette ou votre liseuse pour les appels vidéo, les recettes ou les films.", ["Compatibilité : appareils de 4 à 10 pouces", "Pliable et réglable", "Coloris : noir ou blanc"]),
  "1460083801500815360": { reject: PRIX },
  "1538500837964787712": { reject: "produit de marque tierce, authenticité non garantie" },
  "31B5E81A-C727-4188-ABD0-39430675EA63": t("Support de téléphone moto avec charge rapide QC 3.0", "Support à brancher sur le circuit 12-24 V, charge jusqu'à 18 W.", "Ce support se fixe au guidon et recharge le téléphone en roulant grâce à sa prise USB charge rapide, branchée sur le circuit électrique de la moto.", ["Matière : PA66 renforcé fibre de verre", "Entrée : 12 à 24 V", "Puissance : 18 W max, QC 3.0", "Câble : 150 cm", "Coloris : noir, bleu, rouge ou gris", "Branchement sur la moto à confier à une personne compétente"]),
  "25647F0B-9C2A-4EB3-A36F-994501435AB8": t("Sacoche étanche pour téléphone avec écran tactile", "Pochette déperlante zippée pour téléphone jusqu'à 6 pouces.", "Cette sacoche protège votre téléphone de la pluie tout en laissant l'écran utilisable à travers le film tactile, pour suivre un itinéraire à vélo ou en moto.", ["Matière : TPU tactile", "Compatibilité : téléphones jusqu'à 6 pouces", "Déperlante, fermeture éclair", "Coloris : noir"]),
  "D3D002A0-C9D7-4074-A532-75B82A3477A4": { reject: INFO },
  "2605140914281629900": t("Porte-cartes magnétique avec support pour téléphone", "Étui en simili-cuir qui se fixe au dos du téléphone et sert de béquille.", "Ce porte-cartes aimanté se fixe au dos du téléphone pour garder cartes et papiers sur soi, et se déplie en support.", ["Matière : simili-cuir, doublure microfibre", "Fixation magnétique", "Fonction béquille", "Coloris : bleu, marron, noir, gris, violet ou rose"]),
  "2512020916381623300": t("Support aimanté de grille d'aération avec charge sans fil 15 W", "Support magnétique à clip pour la voiture, recharge le téléphone en roulant.", "Ce support se clipse sur la grille d'aération et maintient le téléphone par aimantation tout en le rechargeant sans fil.", ["Charge sans fil : 15 W", "Fixation : clip de grille d'aération", "Universel", "Coloris : noir ou argent"], "quotidien-accessoires-auto"),
  "1732650819868176384": t("Support de téléphone tour de cou magnétique", "Support souple en silicone à fixation aimantée rapide, pour filmer les mains libres.", "Ce support se porte autour du cou et maintient le téléphone par aimantation pour filmer, suivre une recette ou une vidéo les mains libres.", ["Matières : silicone, ABS, métal", "Dimensions : 28 × 17 × 2 cm", "Fixation magnétique rapide", "Coloris : gris ou bleu saphir"]),
  "1676766755672305664": { reject: DOUBLON },

  // Gadgets : projecteurs
  "1374597131352018944": { reject: PROJECTEUR },
  "046B8A7B-E31A-425C-96CF-D86D66980C1E": { reject: PROJECTEUR },
  "506B3023-4ECA-4043-AA65-92D3AFFC231A": { reject: PROJECTEUR },
  "1380078615743565824": { reject: PROJECTEUR },
  "1439465964776329216": { reject: PROJECTEUR },
  "ED562D2F-BFC1-4148-BD59-0CCA36B03055": { reject: PROJECTEUR },
  "A8F75467-C141-4CD4-AB72-A51166C9274B": { reject: PROJECTEUR },
  "495728BC-4EC8-4DA0-8B3A-B52F469C8AE3": { reject: PROJECTEUR },
  "7F797718-2179-472C-83FA-6BFD36976571": { reject: PROJECTEUR },

  // Pluie
  "DC813071-EED0-47A4-84F0-4AF5AA3ECCC3": t("Poncho coupe-vent et pluie pour la randonnée", "Cape légère en polyester enduit, nombreux motifs.", "Ce poncho léger protège du vent et de la pluie pendant la marche et se range dans le sac.", ["Matière : polyester, enduction PU", "Pour adultes", "Nombreux motifs : vert, étoiles, pois, éclairs, montagne…"]),
  "19A3EFAA-D3C4-4E9F-A149-F32A07ECFC4B": { reject: DOUBLON },
  "2070356093633998849": { reject: "composition « cachemire » non crédible au prix indiqué" },
  "2097885876439138306": t("Châle poncho jacquard à franges", "Grand châle 130 × 150 cm à nouer sur le côté, chaud et polyvalent.", "Ce grand châle jacquard à franges se porte en poncho noué sur le côté ou en étole pour les jours frais.", ["Dimensions : 130 × 150 cm", "Coloris : blanc cassé, bleu et rouge, bleu-gris, noir et kaki"], "mode-chapeaux-echarpes-et-gants"),
  "1527541182254034944": t("Poncho de pluie transparent en EVA", "Cape imperméable taille unique à liseré coloré.", "Ce poncho transparent en EVA protège de la pluie sans cacher votre tenue.", ["Matière : EVA", "Taille unique", "Liseré : noir ou rose"]),
  "1623545337107460096": t("Sac de rangement pour ustensiles de bar", "Sac en polyester de 31 × 15 × 25,5 cm pour shaker et accessoires.", "Ce sac range et transporte shaker, doseurs et ustensiles de bar pour une soirée ou un pique-nique.", ["Matière : polyester", "Dimensions : 31 × 15 × 25,5 cm", "Coloris : gris"], "maison-cuisine-et-accessoires"),
};
