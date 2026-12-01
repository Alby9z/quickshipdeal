/**
 * Arborescence de la boutique (univers → sous-catégories), validée par l'exploitant le 29/11/2026.
 * Le seed crée les catégories manquantes et ne modifie jamais une catégorie existante
 * (nom, ordre, visibilité ou image changés dans l'admin sont conservés).
 * Aucune donnée produit n'est créée ici.
 */
export type SeedCategory = { name: string; slug: string; description: string; children: { name: string; slug: string }[] };

export const SEED_CATEGORIES: SeedCategory[] = [
  {
    name: "Accessoires pour animaux",
    slug: "accessoires-pour-animaux",
    description: "Tout le nécessaire pour le confort, le jeu, les repas et les sorties de vos animaux.",
    children: [
      { name: "Chiens", slug: "animaux-chiens" },
      { name: "Chats", slug: "animaux-chats" },
      { name: "Accessoires et jouets", slug: "animaux-accessoires-et-jouets" },
      { name: "Couchages et confort", slug: "animaux-couchages-et-confort" },
      { name: "Alimentation et accessoires", slug: "animaux-alimentation-et-accessoires" },
      { name: "Toilettage et entretien", slug: "animaux-toilettage-et-entretien" },
      { name: "Transport et sécurité", slug: "animaux-transport-et-securite" },
    ],
  },
  {
    name: "Activités, sport et plein air",
    slug: "activites-sport-et-plein-air",
    description: "Équipements et accessoires pour bouger, s'entraîner et profiter de l'extérieur.",
    children: [
      { name: "Fitness et musculation", slug: "sport-fitness-et-musculation" },
      { name: "Accessoires de sport", slug: "sport-accessoires-de-sport" },
      { name: "Randonnée et camping", slug: "sport-randonnee-et-camping" },
      { name: "Activités extérieures", slug: "sport-activites-exterieures" },
      { name: "Cyclisme et mobilité", slug: "sport-cyclisme-et-mobilite" },
      { name: "Loisirs et détente", slug: "sport-loisirs-et-detente" },
    ],
  },
  {
    name: "Maison, décoration et rangement",
    slug: "maison-decoration-et-rangement",
    description: "Décoration, rangement, cuisine, salle de bain, éclairage et extérieur.",
    children: [
      { name: "Décoration intérieure", slug: "maison-decoration-interieure" },
      { name: "Rangement et organisation", slug: "maison-rangement-et-organisation" },
      { name: "Cuisine et accessoires", slug: "maison-cuisine-et-accessoires" },
      { name: "Salle de bain", slug: "maison-salle-de-bain" },
      { name: "Éclairage", slug: "maison-eclairage" },
      { name: "Mobilier et accessoires", slug: "maison-mobilier-et-accessoires" },
      { name: "Jardin et extérieur", slug: "maison-jardin-et-exterieur" },
      { name: "Linge de maison", slug: "maison-linge-de-maison" },
    ],
  },
  {
    name: "Jouets, bébé et enfants",
    slug: "jouets-bebe-et-enfants",
    description: "Jouets, jeux, éveil et accessoires pour les tout-petits et les plus grands.",
    children: [
      { name: "Jouets éducatifs", slug: "enfants-jouets-educatifs" },
      { name: "Jeux et loisirs", slug: "enfants-jeux-et-loisirs" },
      { name: "Jeux créatifs", slug: "enfants-jeux-creatifs" },
      { name: "Accessoires pour bébé", slug: "enfants-accessoires-pour-bebe" },
      { name: "Éveil et apprentissage", slug: "enfants-eveil-et-apprentissage" },
      { name: "Accessoires pour enfants", slug: "enfants-accessoires-pour-enfants" },
    ],
  },
  {
    name: "High-tech et accessoires",
    slug: "high-tech-et-accessoires",
    description: "Accessoires pour téléphones et ordinateurs, gadgets, objets connectés et audio.",
    children: [
      { name: "Accessoires téléphones", slug: "high-tech-accessoires-telephones" },
      { name: "Accessoires informatiques", slug: "high-tech-accessoires-informatiques" },
      { name: "Gadgets électroniques", slug: "high-tech-gadgets-electroniques" },
      { name: "Accessoires connectés", slug: "high-tech-accessoires-connectes" },
      { name: "Audio et accessoires", slug: "high-tech-audio-et-accessoires" },
    ],
  },
  {
    name: "Beauté et bien-être",
    slug: "beaute-et-bien-etre",
    description: "Accessoires beauté, soin, cheveux et produits de relaxation.",
    children: [
      { name: "Accessoires beauté", slug: "beaute-accessoires-beaute" },
      { name: "Soin et hygiène", slug: "beaute-soin-et-hygiene" },
      { name: "Accessoires cheveux", slug: "beaute-accessoires-cheveux" },
      { name: "Bien-être et relaxation", slug: "beaute-bien-etre-et-relaxation" },
    ],
  },
  // Ajoutés le 01/12/2026 à la demande de l'exploitant (les 6 univers ci-dessus sont conservés).
  {
    name: "Mode et accessoires",
    slug: "mode-et-accessoires",
    description: "Sacs, bijoux, montres, lunettes et accessoires de mode du quotidien.",
    children: [
      { name: "Sacs et bagagerie", slug: "mode-sacs-et-bagagerie" },
      { name: "Bijoux", slug: "mode-bijoux" },
      { name: "Montres", slug: "mode-montres" },
      { name: "Lunettes de soleil", slug: "mode-lunettes-de-soleil" },
      { name: "Chapeaux, écharpes et gants", slug: "mode-chapeaux-echarpes-et-gants" },
      { name: "Ceintures et petite maroquinerie", slug: "mode-ceintures-et-petite-maroquinerie" },
    ],
  },
  {
    name: "Accessoires du quotidien",
    slug: "accessoires-du-quotidien",
    description: "Petits objets pratiques pour la voiture, les voyages, le bureau et la vie de tous les jours.",
    children: [
      { name: "Accessoires auto", slug: "quotidien-accessoires-auto" },
      { name: "Voyage", slug: "quotidien-voyage" },
      { name: "Bureau et papeterie", slug: "quotidien-bureau-et-papeterie" },
      { name: "Objets pratiques", slug: "quotidien-objets-pratiques" },
      { name: "Parapluies et protection", slug: "quotidien-parapluies-et-protection" },
      { name: "Sécurité du quotidien", slug: "quotidien-securite" },
    ],
  },
  {
    name: "Bricolage et outillage",
    slug: "bricolage-et-outillage",
    description: "Outils à main, mesure, éclairage de travail et organisation de l'atelier pour bricoler sereinement.",
    children: [
      { name: "Outillage à main", slug: "bricolage-outillage-a-main" },
      { name: "Mesure et précision", slug: "bricolage-mesure-et-precision" },
      { name: "Lampes torches et frontales", slug: "bricolage-lampes-torches" },
      { name: "Organisation de l'atelier", slug: "bricolage-organisation-atelier" },
    ],
  },
];
