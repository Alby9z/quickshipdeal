/**
 * Arborescence de la boutique (univers → sous-catégories), validée par l'exploitant le 29/11/2026.
 * Le seed crée les catégories manquantes et ne modifie jamais une catégorie existante
 * (nom, ordre, visibilité ou image changés dans l'admin sont conservés).
 * Aucune donnée produit n'est créée ici.
 */
export type SeedCategory = { name: string; slug: string; description: string; children: { name: string; slug: string; description?: string }[] };

export const SEED_CATEGORIES: SeedCategory[] = [
  {
    name: "Accessoires pour animaux",
    slug: "accessoires-pour-animaux",
    description: "Tout le nécessaire pour le confort, le jeu, les repas et les sorties de vos animaux.",
    children: [
      { name: "Chiens", slug: "animaux-chiens", description: "Harnais, laisses, colliers et accessoires de promenade pour sortir votre chien en toute sérénité, par tous les temps." },
      { name: "Chats", slug: "animaux-chats", description: "Jouets, griffoirs et accessoires pensés pour occuper, amuser et chouchouter votre chat à la maison." },
      { name: "Accessoires et jouets", slug: "animaux-accessoires-et-jouets", description: "Jouets interactifs, balles et jeux d'occupation pour stimuler vos animaux et limiter l'ennui." },
      { name: "Couchages et confort", slug: "animaux-couchages-et-confort", description: "Paniers, coussins et plaids douillets pour offrir à votre compagnon un coin repos confortable." },
      { name: "Alimentation et accessoires", slug: "animaux-alimentation-et-accessoires", description: "Gamelles, distributeurs et fontaines pour des repas et une hydratation simples et réguliers." },
      { name: "Toilettage et entretien", slug: "animaux-toilettage-et-entretien", description: "Brosses, gants et accessoires de toilettage pour un pelage net et une maison sans poils." },
      { name: "Transport et sécurité", slug: "animaux-transport-et-securite", description: "Sacs de transport, harnais de voiture et accessoires pour voyager en sécurité avec votre animal." },
    ],
  },
  {
    name: "Activités, sport et plein air",
    slug: "activites-sport-et-plein-air",
    description: "Équipements et accessoires pour bouger, s'entraîner et profiter de l'extérieur.",
    children: [
      { name: "Fitness et musculation", slug: "sport-fitness-et-musculation", description: "Élastiques, tapis et petits équipements pour s'entraîner efficacement à la maison ou en salle." },
      { name: "Accessoires de sport", slug: "sport-accessoires-de-sport", description: "Gourdes, brassards, cordes à sauter et accessoires utiles à toutes vos séances de sport." },
      { name: "Randonnée et camping", slug: "sport-randonnee-et-camping", description: "Lanternes, sacs à dos, hamacs et équipements pratiques pour vos randonnées et nuits en plein air." },
      { name: "Activités extérieures", slug: "sport-activites-exterieures", description: "Accessoires de pêche, d'observation et de pique-nique pour profiter pleinement de l'extérieur." },
      { name: "Cyclisme et mobilité", slug: "sport-cyclisme-et-mobilite", description: "Éclairages, supports de téléphone, antivols et sacoches pour rouler plus sereinement." },
      { name: "Loisirs et détente", slug: "sport-loisirs-et-detente", description: "Instruments, casse-têtes et loisirs créatifs pour se détendre et s'occuper autrement." },
    ],
  },
  {
    name: "Maison, décoration et rangement",
    slug: "maison-decoration-et-rangement",
    description: "Décoration, rangement, cuisine, salle de bain, éclairage et extérieur.",
    children: [
      { name: "Décoration intérieure", slug: "maison-decoration-interieure", description: "Objets déco, cadres, vases et plantes artificielles pour personnaliser chaque pièce." },
      { name: "Rangement et organisation", slug: "maison-rangement-et-organisation", description: "Boîtes, organiseurs et paniers pour gagner de la place et garder un intérieur ordonné." },
      { name: "Cuisine et accessoires", slug: "maison-cuisine-et-accessoires", description: "Ustensiles et accessoires astucieux pour cuisiner plus vite et ranger plus malin." },
      { name: "Salle de bain", slug: "maison-salle-de-bain", description: "Étagères, distributeurs et accessoires pour une salle de bain pratique et bien organisée." },
      { name: "Éclairage", slug: "maison-eclairage", description: "Veilleuses, rubans LED, lampes à détecteur et luminaires d'ambiance pour toute la maison." },
      { name: "Mobilier et accessoires", slug: "maison-mobilier-et-accessoires", description: "Supports, rehausseurs et petits meubles d'appoint pour un intérieur plus fonctionnel." },
      { name: "Jardin et extérieur", slug: "maison-jardin-et-exterieur", description: "Outils, pots et accessoires pour entretenir le jardin, le balcon et les plantes." },
      { name: "Linge de maison", slug: "maison-linge-de-maison", description: "Plaids, housses de coussin, chemins de table et linge pour habiller la maison avec douceur." },
    ],
  },
  {
    name: "Jouets, bébé et enfants",
    slug: "jouets-bebe-et-enfants",
    description: "Jouets, jeux, éveil et accessoires pour les tout-petits et les plus grands.",
    children: [
      { name: "Jouets éducatifs", slug: "enfants-jouets-educatifs", description: "Jouets d'éveil et de construction pour apprendre en s'amusant." },
      { name: "Jeux et loisirs", slug: "enfants-jeux-et-loisirs", description: "Jeux de société, jeux d'extérieur et loisirs à partager en famille." },
      { name: "Jeux créatifs", slug: "enfants-jeux-creatifs", description: "Ardoises, kits de dessin et activités manuelles pour développer la créativité." },
      { name: "Accessoires pour bébé", slug: "enfants-accessoires-pour-bebe", description: "Accessoires pratiques du quotidien pour les repas, les sorties et le confort de bébé." },
      { name: "Éveil et apprentissage", slug: "enfants-eveil-et-apprentissage", description: "Jeux sensoriels et supports d'apprentissage adaptés aux premières découvertes." },
      { name: "Accessoires pour enfants", slug: "enfants-accessoires-pour-enfants", description: "Sacs, gourdes et accessoires du quotidien pour l'école et les sorties." },
    ],
  },
  {
    name: "High-tech et accessoires",
    slug: "high-tech-et-accessoires",
    description: "Accessoires pour téléphones et ordinateurs, gadgets, objets connectés et audio.",
    children: [
      { name: "Accessoires téléphones", slug: "high-tech-accessoires-telephones", description: "Supports, coques, anneaux et accessoires pour utiliser votre téléphone plus confortablement." },
      { name: "Accessoires informatiques", slug: "high-tech-accessoires-informatiques", description: "Hubs, adaptateurs, supports et accessoires pour un poste de travail efficace." },
      { name: "Gadgets électroniques", slug: "high-tech-gadgets-electroniques", description: "Petits appareils malins et gadgets électroniques utiles au quotidien." },
      { name: "Accessoires connectés", slug: "high-tech-accessoires-connectes", description: "Montres et bracelets connectés pour suivre votre activité et vos notifications." },
      { name: "Audio et accessoires", slug: "high-tech-audio-et-accessoires", description: "Enceintes, écouteurs sans fil et accessoires audio pour la maison et les déplacements." },
    ],
  },
  {
    name: "Beauté et bien-être",
    slug: "beaute-et-bien-etre",
    description: "Accessoires beauté, soin, cheveux et produits de relaxation.",
    children: [
      { name: "Accessoires beauté", slug: "beaute-accessoires-beaute", description: "Pinceaux, trousses, miroirs et accessoires pour une routine maquillage soignée." },
      { name: "Soin et hygiène", slug: "beaute-soin-et-hygiene", description: "Brosses nettoyantes, outils de soin et accessoires pour prendre soin de votre peau et de vos ongles." },
      { name: "Accessoires cheveux", slug: "beaute-accessoires-cheveux", description: "Pinces, chouchous, brosses et accessoires pour coiffer et protéger vos cheveux." },
      { name: "Bien-être et relaxation", slug: "beaute-bien-etre-et-relaxation", description: "Masseurs, masques de nuit et accessoires pour se détendre et mieux récupérer." },
    ],
  },
  // Ajoutés le 01/12/2026 à la demande de l'exploitant (les 6 univers ci-dessus sont conservés).
  {
    name: "Mode et accessoires",
    slug: "mode-et-accessoires",
    description: "Sacs, bijoux, montres, lunettes et accessoires de mode du quotidien.",
    children: [
      { name: "Sacs et bagagerie", slug: "mode-sacs-et-bagagerie", description: "Sacs à main, sacs à dos et bananes pour le quotidien, le travail et les voyages." },
      { name: "Bijoux", slug: "mode-bijoux", description: "Colliers, bracelets, bagues et boucles d'oreilles en acier inoxydable et autres matières durables." },
      { name: "Montres", slug: "mode-montres", description: "Montres à quartz, en bois ou en céramique et bracelets de rechange pour tous les styles." },
      { name: "Lunettes de soleil", slug: "mode-lunettes-de-soleil", description: "Lunettes de soleil polarisées, lunettes anti-lumière bleue et étuis de protection." },
      { name: "Chapeaux, écharpes et gants", slug: "mode-chapeaux-echarpes-et-gants", description: "Bonnets, écharpes, gants et casquettes pour affronter chaque saison avec style." },
      { name: "Ceintures et petite maroquinerie", slug: "mode-ceintures-et-petite-maroquinerie", description: "Ceintures, portefeuilles et porte-cartes pour compléter votre tenue au quotidien." },
    ],
  },
  {
    name: "Accessoires du quotidien",
    slug: "accessoires-du-quotidien",
    description: "Petits objets pratiques pour la voiture, les voyages, le bureau et la vie de tous les jours.",
    children: [
      { name: "Accessoires auto", slug: "quotidien-accessoires-auto", description: "Supports, organiseurs et accessoires pratiques pour une voiture rangée et confortable." },
      { name: "Voyage", slug: "quotidien-voyage", description: "Oreillers, organiseurs de valise et accessoires pour voyager léger et organisé." },
      { name: "Bureau et papeterie", slug: "quotidien-bureau-et-papeterie", description: "Carnets, organiseurs de bureau et papeterie pour travailler et s'organiser sereinement." },
      { name: "Objets pratiques", slug: "quotidien-objets-pratiques", description: "Petits objets astucieux qui simplifient la vie de tous les jours." },
      { name: "Parapluies et protection", slug: "quotidien-parapluies-et-protection", description: "Parapluies résistants au vent, capes et protections pour rester au sec." },
      { name: "Sécurité du quotidien", slug: "quotidien-securite", description: "Alarmes personnelles, cadenas, protections RFID et accessoires pour protéger vos biens au quotidien." },
    ],
  },
  {
    name: "Bricolage et outillage",
    slug: "bricolage-et-outillage",
    description: "Outils à main, mesure, éclairage de travail et organisation de l'atelier pour bricoler sereinement.",
    children: [
      { name: "Outillage à main", slug: "bricolage-outillage-a-main", description: "Tournevis, pinces, clés et kits d'outils pour les petits travaux et réparations." },
      { name: "Mesure et précision", slug: "bricolage-mesure-et-precision", description: "Mètres, niveaux, télémètres et pieds à coulisse pour mesurer juste." },
      { name: "Lampes torches et frontales", slug: "bricolage-lampes-torches", description: "Lampes torches, frontales et baladeuses rechargeables pour voir clair partout." },
      { name: "Organisation de l'atelier", slug: "bricolage-organisation-atelier", description: "Boîtes, sacoches et supports pour ranger vos outils et retrouver chaque pièce." },
    ],
  },
];
