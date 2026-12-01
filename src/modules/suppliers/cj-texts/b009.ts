import type { CjText } from "./index";

const PRIX = "prix de vente trop élevé pour ce type d'article";
const DOUBLON = "doublon d'un article déjà retenu";
const INFO = "informations CJ insuffisantes";
const INCOHERENT = "informations CJ incohérentes (matière, poids ou dimensions)";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

/** Lot 9 : fitness, gourdes, rangement, soin du visage, bijoux (données CJ relues le 01/12/2026). */
export const B009: Record<string, CjText> = {
  // Fitness
  "2512070905531607000": t("Élastique de musculation pour pectoraux et bras", "Bande de résistance avec sangle de poitrine et brassards, motif camouflage.", "Cet élastique se fixe autour du buste et des bras pour travailler pectoraux, épaules et bras à la maison ou en déplacement.", ["Contenu : sangle de poitrine et brassards", "Coloris : camouflage vert, gris ou bleu"]),
  "1443804363503046656": t("Élastique d'entraînement à la nage de 4 m", "Tube en latex naturel avec ceinture réglable, pour nager sur place ou renforcer le haut du corps.", "Fixé à la ceinture, ce tube élastique de 4 m permet de nager sur place dans une petite piscine ou de faire des exercices de traction à sec.", ["Matières : latex naturel, néoprène", "Longueur : 4 m", "Diamètres : 3,4 × 9,5 mm ou 4 × 12 mm", "Ceinture réglable de 56 à 100 cm", "Contient du latex : déconseillé en cas d'allergie"]),
  "1393173084424507392": t("Bande élastique de résistance pour fessiers et jambes", "Élastique de 10 à 55 lb (environ 4,5 à 25 kg), livré avec sa pochette.", "Cette bande de résistance accompagne les exercices de fessiers, de jambes et d'étirement, à la maison comme en salle.", ["Résistances : 10, 20, 30, 40 ou 55 lb", "Pochette de rangement incluse"]),
  "090A0254-C5A6-4DBA-83A6-AE6DFD5DB764": { reject: INFO },
  "571F32C2-6561-485D-B210-0864D49F27B0": { reject: "variantes CJ incohérentes avec la description" },
  "4DB6A241-C420-4D7C-91E9-558C3D25B54C": { reject: PRIX },
  "1748551512948744192": { reject: "tapis « de mise à la terre » : allégations de santé non étayées" },
  "A80E1B8E-04BA-4215-A807-E118E0713EFC": t("Tapis de yoga en TPE bicolore", "Tapis antidérapant réversible en TPE, 5 associations de couleurs.", "Ce tapis en TPE bicolore offre une bonne adhérence et un confort régulier pour le yoga, le Pilates ou les étirements.", ["Matière : TPE", "Poids : environ 1 kg", "Coloris : jaune et vert, rose et gris, bleu vif et noir, violet, bleu-gris et marine"]),
  "99BD2D0B-69D6-4270-A5EF-5367881420F7": t("Sac à dos porte-tapis de yoga", "Sac de 46 × 27 cm pour transporter le tapis et les affaires de sport.", "Ce sac à dos transporte le tapis de yoga roulé et les affaires de séance.", ["Dimensions : 46 × 27 cm", "Matières : toile imprimée ou nylon déperlant, doublure polyester", "Plusieurs modèles"]),
  "1367417600304353280": t("Tapis de yoga antidérapant 183 × 61 cm, 7 mm", "Tapis épais en TPE pour débuter le yoga et la gym au sol.", "Avec ses 7 mm d'épaisseur, ce tapis en TPE amortit les appuis et convient bien aux débutants.", ["Matière : TPE", "Dimensions : environ 183 × 61 × 0,7 cm (à 1 à 3 cm près)", "Antidérapant"]),
  "1BB94144-EDA8-4504-B1BD-56A9A7594BF9": t("Tapis rond lavable 80 cm", "Petit tapis tissé à motifs, pour le salon, la chambre ou un coin yoga.", "Ce tapis rond tissé à motifs colorés apporte une touche décorative et se lave facilement.", ["Diamètre : 80 cm", "Tissage machine, lavable", "Coloris : orange, rose, bleu foncé, vert ou bleu lac"], "maison-decoration-interieure"),
  "9055B7EB-559E-4518-90E4-B315A9FA5288": t("Serviette de yoga pliable 185 × 68 cm", "Serviette à poser sur le tapis pour une meilleure tenue pendant les séances.", "Posée sur le tapis, cette serviette absorbe la transpiration et améliore la tenue pendant les séances de yoga.", ["Matière : coton et polyester", "Dimensions : 185 × 68 cm", "Pliable"]),
  "1419581642737061888": t("Rouleau à peinture double", "Rouleau à deux manchons pour peindre plus vite, manche de 31 cm.", "Ce rouleau double couvre une plus grande surface à chaque passage pour peindre murs et plafonds plus rapidement.", ["Matières : plastique, métal, fibres", "Manche : 31 cm", "Manchons : 10 × 6 cm", "Coloris : rouge"], "bricolage-outillage-a-main"),
  "1540995180415954944": { reject: PRIX },

  // Gourdes et accessoires
  "516B64C5-94EF-4A09-8946-A9D987269835": t("Gourde de sport pliable en caoutchouc", "Gourde souple qui se replie une fois vide, pour les sorties sportives.", "Cette gourde souple se replie une fois vide pour prendre un minimum de place dans le sac.", ["Matière : caoutchouc", "Pliable", "Coloris : blanc, vert, blanc et rouge, ou orange"]),
  "1367787602677207040": { reject: INFO },
  "2608190956181601800": t("Gourde isotherme en inox 600 ml", "Gourde à double paroi, intérieur en inox 316L, pour le sport et les balades.", "Cette gourde isotherme garde les boissons au frais ou au chaud pendant les sorties.", ["Intérieur : acier inoxydable 316L ; extérieur : inox 304", "Pièces plastiques : PP ; joint : silicone", "Contenance : 600 ml", "Coloris : bleu, blanc ou violet"]),
  "2606120643561613900": t("Shaker de sport 500 ml", "Gourde shaker pour préparer vos boissons protéinées ou vos mélanges.", "Ce shaker de 500 ml mélange facilement les boissons en poudre avant ou après l'entraînement.", ["Contenance : 500 ml", "Matière : plastique", "Coloris : rose ou jaune"]),
  "2605170303061605800": { reject: "article pour enfants (marquage à vérifier) et prix trop élevé" },
  "2606010650541624000": t("Gourde de sport à paille en Tritan 750 ml ou 1 L", "Grande gourde légère sans BPA, bouchon à paille.", "Cette grande gourde en Tritan, légère et résistante, permet de boire facilement grâce à sa paille intégrée.", ["Matière : Tritan, bouchon en PC", "Contenance : 750 ml ou 1 L", "Coloris : blanc, rose ou noir"]),
  "2605310902251602600": t("Bouteille isotherme inox 650 ml", "Gourde sous vide en inox 304, 6 à 12 h de maintien en température.", "Cette bouteille isotherme à double paroi sous vide garde les boissons chaudes ou froides pendant des heures.", ["Intérieur : acier inoxydable 304", "Isolation : 6 à 12 heures", "Contenance : 650 ml", "Nombreux coloris"]),
  "2604120958051621700": t("Gourde isotherme inox 316 500 ml", "Gourde aux couleurs douces, intérieur en acier inoxydable 316.", "Cette gourde isotherme compacte se glisse dans un sac pour le sport, le bureau ou les balades.", ["Intérieur : acier inoxydable 316", "Contenance : 500 ml", "Coloris : bleu brume, rose, blanc nacré, rose crépuscule ou abricot"]),
  "2605310953431605500": { reject: DOUBLON },
  "1646311412517576704": t("Ceinture de running avec gourde 250 ml", "Ceinture ultralégère avec porte-gourde, pour courir les mains libres.", "Cette ceinture de course légère porte une petite gourde et vos essentiels pour courir sans rien tenir.", ["Matière : polyester", "Gourde de 250 ml incluse", "Coloris : bleu ou gris anthracite"]),
  "2606030209411607800": t("Gourde de sport isotherme à vaporisateur 650 ml", "Bouchon 2 en 1 pour boire ou se rafraîchir en brumisant, inox 316 ou céramique.", "Le bouchon de cette gourde permet de boire ou de vaporiser de l'eau pour se rafraîchir pendant l'effort.", ["Intérieur : inox 316 ou revêtement céramique", "Contenance : 650 ml", "Bouchon 2 en 1 : boire ou brumiser", "Coloris : noir, bleu, rose ou argent"]),
  "2605070720341625700": { reject: PRIX },
  "1570359747017191424": t("Gourde de sport 1 L en plastique dégradé", "Bouteille de 29,5 cm en plastique alimentaire, nombreuses couleurs.", "Cette grande gourde d'un litre aide à suivre son hydratation pendant le sport ou au bureau.", ["Matière : plastique alimentaire", "Contenance : environ 1 L", "Dimensions : 29,5 × 7,5 cm", "Nombreux coloris unis ou en dégradé"]),

  // Rangement
  "1366928121550475264": { reject: PRIX },
  "1708021717051908096": { reject: INCOHERENT },
  "1938506514211307521": t("Organisateur de maquillage transparent à 7 compartiments", "Rangement en acrylique pour palettes et rouges à lèvres, 19 × 15,8 × 4,5 cm.", "Cet organisateur transparent range palettes de fards et rouges à lèvres à la verticale, dans un tiroir ou sur la coiffeuse.", ["Matière : acrylique sans BPA", "Dimensions : 19 × 15,8 × 4,5 cm", "7 compartiments", "Entretien : eau et savon doux"]),
  "6867517C-B1BD-4CEC-9593-91442A769187": { reject: INFO },
  "EA06D511-7C83-4901-9BCC-BA06A1089E0D": t("Panier de rangement tressé en osier", "Corbeille naturelle pour télécommandes, papeterie, fruits ou cosmétiques.", "Ce panier tressé range les petits objets du quotidien tout en apportant une touche naturelle à la pièce.", ["Matière : osier / paille tressée", "Usages : télécommandes, papeterie, fruits, cosmétiques, magazines…"]),
  "1394905952481841152": { reject: INCOHERENT },
  "6B9D9313-96F1-4A45-A5FB-11840F9B5572": { reject: INCOHERENT },
  "2611120705291625500": t("Panier de rangement en plastique PP", "Corbeille ajourée pour ranger linge, télécommandes, papeterie ou cosmétiques.", "Ce panier en plastique coloré garde tiroirs, étagères et salle de bain bien rangés.", ["Matière : PP", "Coloris : rose, bleu clair, gris, vert clair, violet ou camel"]),
  "1382891848409944064": t("Boîte cache-multiprise à pieds décoratifs", "Rangement ajouré pour dissimuler multiprise et câbles sur le bureau ou au salon.", "Cette boîte dissimule la multiprise et les câbles tout en laissant passer l'air grâce à ses ouvertures.", ["Ouvertures d'aération", "Usage : bureau, salon, chambre", "2 modèles"]),
  "2119895208498872322": { reject: PRIX },
  "2611100923441620400": t("Boîte à bijoux de voyage en velours", "Coffret 258 × 180 × 86 mm pour ranger bagues, colliers et boucles d'oreilles.", "Ce coffret en velours protège et organise vos bijoux, à la maison comme en voyage.", ["Matière : velours", "Dimensions : 258 × 180 × 86 mm", "Plusieurs coloris"]),
  "1530493654060773376": t("Étui zippé pour montre en simili-cuir", "Petite boîte de 10 × 8 × 8 cm pour protéger une montre en voyage.", "Cet étui zippé protège une montre des chocs et des rayures pendant les déplacements.", ["Matière : simili-cuir PU", "Dimensions : 10 × 8 × 8 cm", "Coloris : noir, orange ou vert foncé"]),
  "2120793835838156802": { reject: INCOHERENT },

  // Mobilier et accessoires
  "1364783146721218560": { reject: "produit de marque tierce, authenticité non garantie" },
  "2605070148581639400": t("Support décoratif pour chargeur de montre connectée", "Socle coloré qui accueille le chargeur magnétique de la montre, compatible Apple ou Huawei.", "Ce petit socle maintient le chargeur magnétique de votre montre connectée pour la recharger sur la table de nuit ou le bureau.", ["Matières : plastique et alliage", "Compatibilité : Apple Watch ou Huawei (CW03, CW04, CW05) selon le modèle", "Chargeur non fourni", "Coloris : jaune, blanc crème, vert moutarde, bleu océan, rose pêche ou violet"], "high-tech-accessoires-connectes"),

  // Soin du visage
  "FFF882C2-56E3-457C-80E5-6324B0E652DF": { reject: "produit de marque tierce, alimenté par adaptateur secteur" },
  "1387649858789314560": { reject: DOUBLON },
  "2610090403371614500": { reject: DOUBLON },
  "1407160216713302016": { reject: DOUBLON },
  "C5A531DD-F0DB-43B0-B5FC-035C7D6E5AEE": { reject: PRIX },
  "1501185409869688832": t("Brosse nettoyante visage à charge sans fil", "Brosse vibrante à 3 vitesses, recharge par induction 5 V.", "Cette brosse vibrante nettoie le visage en douceur et se recharge simplement posée sur sa base à induction.", ["Recharge sans fil, 5 V", "3 vitesses", "Coloris : vert clair"], "beaute-accessoires-beaute"),
  "1388044809146601472": t("Épilateur électrique et brosse visage 2 en 1", "Appareil rechargeable avec têtes interchangeables : épilation et nettoyage du visage.", "Cet appareil rechargeable combine un épilateur pour le corps et une brosse de nettoyage pour le visage.", ["Matière : ABS", "Rechargeable", "Dimensions : 45 × 30 × 150 mm"], "beaute-accessoires-beaute"),
  "1570299456879341568": { reject: PRIX },
  "1762836211175002112": { reject: DOUBLON },
  "2603241147411622000": t("Brosse nettoyante visage rotative rechargeable", "Brosse en silicone à 3 vitesses, rotation réversible.", "Cette brosse rotative en silicone nettoie la peau en douceur. Sa rotation s'inverse et sa vitesse se règle sur 3 niveaux.", ["Tête en silicone", "3 vitesses, rotation réversible", "Rechargeable", "Coloris : rose ou blanc"], "beaute-accessoires-beaute"),
  "2060966780717887489": { reject: INFO },
  "2611201037231608400": { reject: PRIX },
  "2061003838333251586": { reject: INFO },

  // Bijoux
  "B3755D2C-7B91-4742-8633-71A4BE97FE1E": t("Pendentif en acier inoxydable, en collier ou porte-clés", "Bijou en acier inoxydable doré, or rose ou argenté.", "Ce pendentif en acier inoxydable se porte en collier ou s'accroche en porte-clés.", ["Matière : acier inoxydable", "Collier : 51 à 80 cm, rallonge de 10 cm maximum", "Coloris : doré, or rose ou argenté"]),
  "9AD23DDE-C977-4CA0-B61B-9F3F7B816D05": t("Chaîne homme maille large en acier inoxydable", "Collier de 15 mm de large, longueur 60, 70 ou 75 cm.", "Cette chaîne à grosses mailles en acier inoxydable affirme un style rock ou hip-hop.", ["Matière : acier inoxydable", "Largeur : 15 mm", "Longueurs : 60, 70 ou 75 cm"]),
  "02E2BF56-4D08-4B75-8CCD-2571C26686B2": t("Collier pendentif tête de mort en acier", "Pendentif de 16 × 25 mm sur chaîne de 50 cm, sans nickel.", "Ce collier à pendentif tête de mort en acier titane apporte une touche rock à votre tenue.", ["Matière : acier titane, sans nickel", "Pendentif : 16 × 25 mm", "Chaîne : 50 cm", "Coloris : noir, doré ou argenté"]),
  "1717027656706830336": t("Boucles d'oreilles en argent 925 et pierre", "Puces en argent 925 avec pierre de lune, agate noire ou turquoise synthétique.", "Ces boucles d'oreilles en argent 925 sont ornées d'une pierre au choix, dans une finition dorée ou platine.", ["Matière : argent 925, finition plaquée", "Pierres : pierre de lune, agate noire ou turquoise synthétique", "Finitions : doré ou couleur platine"]),
  "2505100133301606800": { reject: "nature de la pierre (moissanite) non garantie au prix indiqué" },
};
