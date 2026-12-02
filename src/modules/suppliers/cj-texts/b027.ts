import type { CjText } from "./index";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

const DOUBLON = "doublon fonctionnel d'un produit déjà retenu";
const MARQUE = "accessoire dédié à une marque tierce ou marque citée dans le titre ou la fiche";
const PRIX = "prix très au-dessus du marché pour ce type de produit";
const HORS = "hors sujet pour la boutique ou la sous-catégorie";
const VETEMENT = "vêtement : hors de l'offre de la boutique";
const SECTEUR = "appareil électrique sur secteur : conformité CE non attestée par CJ";

/** Lot 27 : couchages chat, sacs étanches, bain, loupes, voyage (données CJ relues le 02/12/2026). */
export const B027: Record<string, CjText> = {
  "1985598295150559233": t("Panier grotte pour chat « pot de miel »", "Couchage semi-fermé en peluche, au design de pot de miel.", "Ce panier en forme de pot de miel offre au chat un abri douillet et semi-fermé où se cacher et dormir. La peluche est douce et ne peluche pas facilement.", ["Matière : peluche et garnissage en coton", "Forme semi-fermée type grotte", "Adapté aux chats et chatons de petite taille"]),
  "2118956830531989505": t("Hamac pour chat en macramé", "Hamac suspendu fait main avec coussin en peluche et kit de fixation.", "Ce hamac en macramé fait main se suspend au mur ou au plafond et offre au chat un couchage en hauteur qui se balance doucement, tout en décorant la pièce.", ["Macramé tressé à la main, coloris blanc", "Coussin en peluche inclus", "Kit de fixation fourni", "Deux tailles : 30 × 90 cm ou 40 × 120 cm"]),
  "1854724572269400064": t("Tunnel-lit pour chat avec tapis amovible", "Tunnel en peluche grise pour jouer et se reposer, tapis lavable.", "Ce tunnel en peluche sert à la fois de cachette, de terrain de jeu et de couchage. Le tapis intérieur se retire pour être lavé.", ["Matière : peluche douce, coloris gris", "Tapis amovible et lavable", "Convient aux chats, chatons, petits chiens et lapins", "Dimensions emballé : 29 × 29 × 11 cm"]),
  "2603240649241636700": { reject: VETEMENT },
  "2609240541121618400": { reject: VETEMENT },
  "2610060034421624200": { reject: VETEMENT },
  "2607091147331631300": { reject: VETEMENT },
  "4B84EBB3-A49F-47F1-8936-39C09955F202": t("Sac étanche flottant 15 L", "Sac étanche avec compartiment séparé pour les affaires mouillées.", "Ce sac étanche de 15 litres flotte sur l'eau et protège vos affaires à la plage, en kayak ou à la piscine. Une séparation intérieure isole le linge mouillé des affaires sèches.", ["Capacité : 15 L", "Séparation sec / mouillé", "Flotte sur l'eau", "Plusieurs coloris disponibles"]),
  "1469599984449097728": { reject: DOUBLON },
  "53124578-3264-4AEB-8649-23B150B91896": { reject: DOUBLON },
  "0239F997-E81D-426B-9FA8-9F7D72A0EF9C": t("Coussin de baignoire à ventouses", "Appui-tête de bain antidérapant, 33 × 35,5 cm.", "Ce coussin se fixe à la baignoire grâce à ses ventouses et soutient la tête et la nuque pour un bain plus confortable.", ["Dimensions : 33 × 35,5 × 10 cm", "Ventouses antidérapantes", "Coloris : blanc ou bleu"]),
  "0B7D56BC-4BD6-4EE0-AA67-2E7365AB43D9": { reject: DOUBLON },
  "1385133587900272640": { reject: "allégation de soin (« réparation des cervicales », anti-ronflement) non justifiée" },
  "1369088296097026048": { reject: SECTEUR },
  "2408230638001607300": t("Loupe à main rechargeable avec éclairage LED", "Grande lentille acrylique de 130 mm, grossissement 3×.", "Cette loupe à main dispose d'une large lentille de 130 mm et d'un éclairage LED intégré rechargeable, pratique pour lire les petits caractères, coudre ou bricoler.", ["Grossissement : 3×", "Diamètre de la lentille : 130 mm", "Éclairage LED rechargeable", "Poids net : 386 g"], "high-tech-gadgets-electroniques"),
  "55502A6F-AC5A-4585-9C19-9EA2BE1B82AD": t("Loupe de bijoutier 10× avec LED", "Loupe de poche en métal et verre optique, lentille de 21 mm.", "Cette loupe de bijoutier grossit 10 fois et intègre un éclairage LED pour examiner bijoux, pierres, timbres ou composants.", ["Grossissement : 10×", "Diamètre de la lentille : 21 mm", "Matière : métal et verre optique", "Éclairage LED intégré"]),
  "1391292094290726912": t("Porte-documents de voyage multifonction", "Étui pour passeport, cartes et papiers, noir ou marron foncé.", "Cet étui de voyage regroupe passeport, pièce d'identité et cartes bancaires dans un seul porte-documents compact.", ["Emplacements : passeport, pièce d'identité, cartes, chèques", "Coloris : noir ou marron foncé", "Poids : environ 120 g"], "quotidien-voyage"),
  "2607030135291624400": { reject: "accessoire pour le tabac : hors de l'offre de la boutique" },
  "1599689318652719104": { reject: "accessoire pour le tabac : hors de l'offre de la boutique" },
  "1497180713454276608": { reject: MARQUE },
  "2611030308321638400": { reject: PRIX },
  "3FA9076B-1CA0-4275-AB5E-B465956153BC": { reject: "narguilé présenté comme gourde : fiche trompeuse et produit hors offre" },
  "2606040858121622000": t("Gourde inox 550 ml avec stickers et bracelet", "Gourde en acier inoxydable livrée avec planche d'autocollants et bracelet.", "Cette gourde en acier inoxydable de 550 ml se personnalise avec la planche d'autocollants fournie. Un bracelet assorti complète le coffret.", ["Capacité : 550 ml", "Matière : acier inoxydable", "Dimensions : 24,7 × 7,2 cm", "Contenu : gourde, autocollants, bracelet", "Coloris : noir, bleu lac, vert clair, orange ou violet"]),
  "1577617940902588416": { reject: MARQUE },
  "1647193485142929408": { reject: PRIX },
};
