import type { CjText } from "./index";

const t = (name: string, short: string, intro: string, specs: string[], category?: string): CjText => ({
  name,
  short,
  description: `${intro}\n\n**Caractéristiques**\n${specs.map((s) => `- ${s}`).join("\n")}`,
  ...(category ? { category } : {}),
});

const DOUBLON = "doublon fonctionnel d'un produit déjà retenu";
const MARQUE = "accessoire dédié à une marque tierce ou marque citée dans le titre ou la fiche";
const INSUFFISANT = "informations CJ insuffisantes ou incohérentes pour rédiger une fiche fiable";
const PRIX = "prix très au-dessus du marché pour ce type de produit";
const HORS = "hors sujet pour la boutique ou la sous-catégorie";
const VETEMENT = "vêtement : hors de l'offre de la boutique";
const SECTEUR = "appareil électrique sur secteur ou chargeur non européen : conformité CE non attestée par CJ";
const RADIO = "appareil radio (Bluetooth) : conformité CE (directive RED) non attestée";
const DESINFECTION = "allégation de désinfection non justifiée";

/** Lot 26 : chiens, sport, vélo, mobilier, jardin, bracelets, outillage, mesure (données CJ relues le 02/12/2026). */
export const B026: Record<string, CjText> = {
  "2118951287541846017": t("Distributeur de sacs à crottes pour chien", "Étui compact à accrocher à la laisse, 3 coloris.", "Ce distributeur s'accroche à la laisse pour toujours avoir un sac à portée de main pendant la promenade.", ["Matière : plastique", "Dimensions : 9,5 × 4 cm", "Coloris : rouge, vert ou bleu"]),
  "2118957242168692737": { reject: PRIX },
  "2118958199851687937": { reject: DOUBLON },
  "1794575018845163520": t("Distributeur de sacs « capsule » pour laisse", "Étui arrondi blanc et gris translucide, à fixer à la laisse.", "Ce distributeur au design de capsule spatiale se fixe à la laisse et délivre les sacs un à un pendant la promenade.", ["Design capsule, blanc et gris translucide", "Fixation sur la laisse", "Poids : environ 80 g"]),
  "1381550488859840512": { reject: HORS },
  "1418020063172235264": { reject: INSUFFISANT },
  "1402569690718539776": { reject: PRIX },
  "2118962097151750146": { reject: INSUFFISANT },
  "7C41B9C7-5B4C-45E0-AD05-CF9B528ECE8B": t("Serviette rafraîchissante de sport", "Serviette en microfibre à mouiller pour se rafraîchir pendant l'effort.", "Il suffit de mouiller, d'essorer et de secouer cette serviette pour qu'elle procure une sensation de fraîcheur pendant le sport, la randonnée ou les journées chaudes.", ["Matière : microfibre respirante", "Réactivable en la mouillant à nouveau", "Usage : sport, yoga, course, randonnée", "Coloris : bleu, rouge, vert, violet ou gris"]),
  "2408260900291620300": t("Sac de sport avec compartiment à chaussures", "Sac de voyage et de fitness à porter en bandoulière.", "Ce sac de sport sépare vos chaussures du reste de vos affaires grâce à son compartiment dédié : pratique pour la salle comme pour les week-ends.", ["Doublure : toile Oxford", "Compartiment chaussures indépendant", "Portage main ou bandoulière", "Coloris : noir", "Poids : environ 1 kg"]),
  "2F212AE6-72B9-46DB-A5F6-CC0683494DC2": { reject: DOUBLON },
  "1522859974630846464": t("Sacoche de selle vélo 2,5 L avec housse de pluie", "Sacoche arrière imperméable à fixer sous la selle.", "Cette sacoche de selle range chambre à air, outils et clés, avec une housse de pluie fournie pour les sorties humides.", ["Matière : polyester imperméable", "Capacité : 2,5 L", "Dimensions : 13,5 × 13 × 26 cm", "Housse de pluie incluse"]),
  "11CF0867-F9E4-499F-8BB5-21F8A3FD5167": { reject: INSUFFISANT },
  "1490915062502789120": t("Sacoche de porte-bagages vélo 10 L", "Sacoche imperméable en toile Oxford 600D.", "Cette sacoche se fixe sur le porte-bagages pour emporter courses, vêtements de pluie ou pique-nique à vélo.", ["Matière : toile Oxford 600D", "Capacité : 10 L", "Dimensions : 41 × 18 × 18 cm", "Coloris : noir"]),
  "2408300937531608000": { reject: SECTEUR },
  "2407040211171605200": t("Boîte à téléphone « pause écran »", "Boîte transparente pour ranger le téléphone pendant le travail ou les repas.", "Cette boîte transparente aide à mettre le téléphone de côté pendant le travail, les devoirs ou les repas, tout en gardant un œil sur les notifications importantes.", ["Matière : ABS", "Coloris : blanc, rose, bleu ciel, noir ou violet", "Poids : environ 240 g"]),
  "1758821803981545472": { reject: PRIX },
  "2412160243491602900": { reject: INSUFFISANT },
  "1392426429546893312": t("Porte-revues en rotin et bois style nordique", "Range-magazines d'une étagère, noir ou bois naturel.", "Ce porte-revues au style nordique range magazines, journaux et livres à côté du canapé avec une touche naturelle.", ["Matières : bois et rotin", "Dimensions : 32 × 29 × 28 cm", "Coloris : noir ou bois naturel", "Poids : environ 2 kg"]),
  "82B24791-E146-456F-810C-11BDF4510677": t("Petit arrosoir en cuivre", "Arrosoir décoratif à long bec pour plantes d'intérieur.", "Ce petit arrosoir en cuivre poli arrose avec précision vos plantes d'intérieur grâce à son long bec, et décore une étagère entre deux arrosages.", ["Matière : cuivre, finition électrolytique", "Long bec verseur", "Poids : environ 125 g", "Fabrication métal poli : légères marques possibles"]),
  "B14AEF49-575A-434C-9995-0C490CB35DC7": t("Vaporisateur à plantes en inox poli miroir", "Petit pulvérisateur argent ou doré pour plantes en pot.", "Ce vaporisateur en inox poli brumise les feuilles de vos plantes en pot et apporte une touche élégante à votre intérieur.", ["Matière : inox 304 et plastique", "Finition : poli miroir", "Coloris : argent ou or"]),
  "1386552897088655360": { reject: DESINFECTION },
  "1386992372705005568": { reject: MARQUE },
  "E8D8E8B4-9FCE-49FE-919E-D8070E6BAB49": { reject: DESINFECTION },
  "1391984618588213248": { reject: MARQUE },
  "CA815DC8-91C0-4AD4-A2E9-4369B8E24598": { reject: "cuir de crocodile annoncé : espèce réglementée (CITES), origine non attestée" },
  "2604190740491639600": t("Bracelet de montre en cuir « crazy horse »", "Bracelet en cuir véritable vieilli, de 20 à 26 mm.", "Ce bracelet en cuir crazy horse prend une belle patine avec le temps et donne du caractère à une montre classique.", ["Matière : cuir véritable crazy horse", "Largeurs : 20, 22, 24 ou 26 mm", "Coloris : noir mat, marron mat, rouge mat, beige ou bleu"]),
  "41DE1AF4-B823-4E25-AC17-F82A508565C3": { reject: MARQUE },
  "AEC88950-AB39-4AE8-899F-53818E66FF8F": { reject: PRIX },
  "2512240917291619000": { reject: MARQUE },
  "1693229786556018688": { reject: MARQUE },
  "D0DCA1A1-6206-4AAE-A10B-66C85A4FA786": { reject: RADIO },
  "EE51B477-A926-486E-838D-18876A591C25": { reject: MARQUE },
  "1643774110943678464": { reject: MARQUE },
  "2603040653281609400": { reject: MARQUE },
  "5C4A3F7B-5959-4C8F-A63C-E202A9CEE5B7": { reject: VETEMENT },
  "AA7E88BF-D769-411A-A611-9BCC36C52A11": { reject: VETEMENT },
  "2502040643561621100": { reject: INSUFFISANT },
  "2609240646461628900": t("Coffret soie : taie, masque de nuit et chouchou", "Trio en soie pour la nuit, 10 coloris.", "Ce coffret réunit une taie d'oreiller, un masque de nuit et un chouchou en soie : une idée cadeau douce pour les cheveux et le sommeil.", ["Contenu : 1 taie d'oreiller, 1 masque de nuit, 1 chouchou", "Matière : soie", "10 coloris au choix", "Poids : environ 500 g"]),
  "2609141030141621500": { reject: VETEMENT },
  "1584860862639255552": { reject: SECTEUR },
  "B3A33B8E-1508-4A37-9DE4-7F656A04EA7A": { reject: INSUFFISANT },
  "1651851203522863104": { reject: "présenté comme équipement de « méridiens » : allégation de bien-être non justifiée" },
  "2510190646371642200": { reject: RADIO },
  "AC89F9C7-20ED-42A7-B55D-B46770D6EFCC": { reject: INSUFFISANT },
  "1465169821309210624": t("Mini tournevis électrique de précision", "Tournevis compact pour petits appareils électroniques.", "Ce mini tournevis électrique démonte et remonte les petites vis des téléphones, consoles et petits appareils sans fatiguer le poignet.", ["Format compact et portable", "Usage : petite électronique, réparations", "Poids : environ 140 g"]),
  "2502180734261615700": { reject: DOUBLON },
  "1798188959688830976": t("Perceuse-tournevis de précision 2 en 1", "Outil 3,6 V rechargeable pour perçages et vissages fins.", "Cet outil de précision 2 en 1 perce et visse dans les petits travaux de maquette, de bijouterie ou de réparation.", ["Tension : 3,6 V", "Batterie : lithium-ion 350 mAh", "Charge : 2 h 30 à 3 h", "Matières : aluminium et acier"]),
  "1617F56F-02EA-42F7-8E59-496EBD60A26A": { reject: DOUBLON },
  "1451381840119205888": t("Anémomètre numérique de poche", "Mesure la vitesse et la température du vent, de 0,3 à 30 m/s.", "Cet anémomètre de poche mesure la vitesse du vent, sa température et son niveau sur l'échelle de Beaufort : utile pour la voile, le cerf-volant, le drone ou le bricolage.", ["Plage de mesure : 0,3 à 30 m/s", "Précision : ± 5 %", "Mesures : vitesse, température, force du vent", "Poids : environ 180 g"]),
  "1470688139512254464": { reject: DOUBLON },
  "C4E59AE4-1875-4753-BD37-F309B4CAE769": { reject: MARQUE },
  "8B4B7159-472B-4A1C-A71C-A9BEC5B5B4E0": { reject: HORS },
};
