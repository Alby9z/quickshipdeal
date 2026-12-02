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
const CHEVEUX = "allégation de pousse des cheveux non justifiée";

/** Lot 31 : chien, chat, voyage, éclairage, montres, gourdes (données CJ relues le 02/12/2026). */
export const B031: Record<string, CjText> = {
  "2118963300875055105": { reject: DOUBLON },
  "1714855823715225600": t("Sacs à déjections pour chien avec distributeur", "Rouleaux de sacs épais et anti-fuite, livrés avec un distributeur.", "Ces sacs épais et étanches facilitent le ramassage pendant la promenade. Ils sont livrés en rouleaux avec un distributeur à accrocher à la laisse.", ["Sacs épais et anti-fuite", "Distributeur inclus", "Conditionnement : 6 rouleaux et 1 distributeur, ou 30 rouleaux et 2 distributeurs", "Coloris : vert ou noir"]),
  "1672467558920245248": { reject: CHEVEUX },
  "2511290705541621200": { reject: CHEVEUX },
  "2118960508399726593": { reject: PRIX },
  "2511110130591619600": { reject: DOUBLON },
  "2090345818871013378": { reject: INSUFFISANT },
  "1496816967460458496": { reject: INSUFFISANT },
  "F82F1DB7-6B36-498B-AFFC-20CFCE70FA9C": t("Hamac de fenêtre à ventouses pour chat", "Couchage suspendu à fixer sur une vitre pour que le chat profite de la vue.", "Ce hamac se fixe sur une fenêtre grâce à de solides ventouses. Le chat s'y installe au soleil pour observer l'extérieur.", ["Fixation par ventouses sur vitre", "Coloris : vert ou kaki", "Poids : environ 700 g"], "animaux-couchages-et-confort"),
  "2611230457331626700": { reject: VETEMENT },
  "2608190704561618200": { reject: VETEMENT },
  "2608210838091600400": { reject: VETEMENT },
  "2608250618231605900": { reject: VETEMENT },
  "1618465310351306752": { reject: "réchaud à gaz : appareil à combustion, hors de l'offre de la boutique" },
  "2607270908291615200": t("Sac de voyage étanche avec compartiment séparé", "Sac de 42 × 30 × 19 cm, séparation sec / mouillé, 6 coloris.", "Ce sac de voyage imperméable sépare les affaires sèches des affaires mouillées. Il convient au sport, à la piscine et aux week-ends.", ["Dimensions : 42 × 30 × 19 cm", "Tissu imperméable", "Séparation sec / mouillé", "Coloris : noir, beige, bleu, vert, violet ou rose"], "mode-sacs-et-bagagerie"),
  "2509050725401624300": { reject: HORS },
  "1728962873520566272": { reject: VETEMENT },
  "1383958670869663744": { reject: PRIX },
  "2607310255541621300": { reject: DOUBLON },
  "2611101003311629000": { reject: DOUBLON },
  "2119840576242110466": { reject: INSUFFISANT },
  "E233FB9D-210C-4BB8-9C2F-BFC01D13D6CC": { reject: INSUFFISANT },
  "1577267C-470D-47AC-A843-181F94E4FFAE": t("Lampe livre en bois massif", "Lampe LED qui s'ouvre comme un livre, alimentation USB, 3 tailles.", "Cette lampe en forme de livre s'allume en l'ouvrant et diffuse une lumière douce sur une table de chevet ou une étagère. Elle s'alimente en USB.", ["Couverture en bois massif", "Éclairage LED, blanc chaud ou blanc", "Alimentation USB (basse tension)", "Tailles : 2,5 × 9 × 12,1 cm, 2,5 × 11 × 14,7 cm ou 2,5 × 17 × 21 cm"], "maison-eclairage"),
  "2503280213321628100": { reject: MARQUE },
  "2611260517311631200": { reject: INSUFFISANT },
  "1555407040405843968": { reject: MARQUE },
  "1572887129791934464": { reject: MARQUE },
  "2603090856221603400": t("Écrin de voyage pour montres", "Étui rigide en simili-cuir microfibre pour transporter ses montres.", "Cet écrin protège les montres pendant les déplacements grâce à sa coque rigide et ses compartiments intérieurs.", ["Matière : simili-cuir microfibre", "Coque rigide", "Finitions : grain croco noir, grain litchi marron ou café, lisse noir ou vert"], "mode-montres"),
  "1591709527781683200": t("Étui à lunettes en cuir", "Étui plat en cuir effet « crazy horse », 18 × 9,7 cm.", "Cet étui plat en cuir protège une paire de lunettes dans un sac ou une poche, avec une patine qui se bonifie avec le temps.", ["Matière : cuir effet « crazy horse »", "Dimensions : 18 × 2 × 9,7 cm", "Poids : environ 40 g"], "mode-ceintures-et-petite-maroquinerie"),
  "2603120635121602900": { reject: MARQUE },
  "2119889295859826690": { reject: INSUFFISANT },
  "1E032640-F0B3-433E-BD47-E89CBDBB3F68": t("Sac repas isotherme en papier Tyvek", "Sac-repas étanche et léger, doublure aluminium, fermeture aimantée.", "Ce sac-repas en papier technique Tyvek, léger et étanche, garde les aliments au chaud ou au frais grâce à sa doublure en aluminium.", ["Matière : papier Tyvek et doublure aluminium", "Fermeture aimantée", "Dimensions : 20 × 15 × 23 cm", "Étanche, réutilisable"]),
  "2605291240471638500": t("Gourde isotherme 1,2 L avec paille", "Gourde en inox à intérieur céramique, garde la température 6 à 12 h.", "Cette grande gourde de 1,2 litre en acier inoxydable possède un intérieur en céramique et une paille intégrée. Elle maintient la température des boissons de 6 à 12 heures.", ["Capacité : 1 200 ml", "Extérieur en acier inoxydable 304, intérieur céramique", "Maintien de la température : 6 à 12 h", "Paille et sangle de transport", "4 décors au choix"]),
  "1727232958853033984": { reject: DOUBLON },
  "1401874984875462656": { reject: DOUBLON },
  "2601140839171621600": { reject: DOUBLON },
  "2503020806201604900": { reject: INSUFFISANT },
  "2610150906111601100": { reject: DOUBLON },
  "2602100340281607400": { reject: PRIX },
  "1562381081754742784": { reject: PRIX },
  "2608080231291620800": { reject: DOUBLON },
};
