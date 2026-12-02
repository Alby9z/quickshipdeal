import { db } from "@/lib/db";
import { productSlugsInContent } from "./queries";

/**
 * Articles du blog rédigés à partir du catalogue réel (produits publiés au 02/12/2026).
 * Chaque lien /produit/… est vérifié au moment de l'application : un produit absent ou dépublié
 * bloque l'article (il reste en brouillon) pour ne jamais renvoyer vers une page vide.
 * Aucune allégation de santé, aucun chiffre inventé, aucun délai ni prix de livraison promis.
 */
export type EditorialCategory = { slug: string; name: string; description: string };
export type EditorialPost = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  /** Produit dont la première photo sert d'illustration. */
  coverProduct: string;
  coverAlt: string;
  content: string;
};

export const EDITORIAL_CATEGORIES: EditorialCategory[] = [
  { slug: "animaux", name: "Animaux", description: "Promenades, trajets et confort du quotidien avec un chien ou un chat." },
  { slug: "plein-air-et-voyage", name: "Plein air et voyage", description: "Bien préparer un week-end de randonnée, un bivouac ou un long trajet." },
  { slug: "maison", name: "Maison", description: "Cuisine, rangement et petits travaux : des idées concrètes pour la maison." },
  { slug: "bureau-et-organisation", name: "Bureau et organisation", description: "Un espace de travail plus confortable et mieux organisé." },
];

const p = (slug: string, label: string) => `[${label}](/produit/${slug})`;

export const EDITORIAL_POSTS: EditorialPost[] = [
  {
    slug: "promener-son-chien-par-tous-les-temps",
    title: "Promener son chien par tous les temps : l'équipement qui change tout",
    excerpt: "Harnais, laisse, visibilité la nuit, pluie : comment choisir un équipement de promenade adapté à votre chien et à la saison.",
    category: "animaux",
    tags: ["chien", "promenade", "hiver"],
    seoTitle: "Promener son chien par tous les temps : bien s'équiper",
    seoDescription: "Harnais ou collier, laisse fixe ou rétractable, visibilité la nuit et protection contre la pluie : nos conseils pour des promenades sereines.",
    coverProduct: "harnais-lumineux-led-rechargeable-pour-chien",
    coverAlt: "Chien équipé d'un harnais lumineux pour la promenade du soir",
    content: `En automne et en hiver, les promenades se font souvent à la tombée de la nuit, sous la pluie ou sur des trottoirs glissants. Un équipement bien choisi rend ces sorties plus agréables pour vous comme pour votre chien.

## Harnais ou collier ?

Le harnais répartit la traction sur le poitrail plutôt que sur le cou. Il est particulièrement apprécié pour les chiens qui tirent en laisse, les petits gabarits et les chiens âgés. Choisissez-le à la bonne taille : on doit pouvoir glisser deux doigts sous les sangles, sans que le chien puisse en sortir en reculant.

- Pour un usage quotidien, un modèle en maille respirante reste confortable longtemps : ${p("harnais-et-laisse-pour-chien-en-maille-respirante", "harnais et laisse en maille respirante")}.
- Pour un chien âgé ou qui a du mal à se relever, une poignée de maintien aide à l'accompagner dans les escaliers ou à la montée en voiture : ${p("harnais-de-soutien-pour-chien-age", "harnais de soutien pour chien âgé")}.

## Être vu à la nuit tombée

Dès que la lumière baisse, l'enjeu principal est d'être visible des voitures et des cyclistes. Un harnais lumineux rechargeable se repère de loin et évite les piles jetables : ${p("harnais-lumineux-led-rechargeable-pour-chien", "harnais lumineux LED rechargeable")}. Les bandes réfléchissantes d'un vêtement de pluie complètent utilement l'éclairage.

## Laisse fixe ou rétractable ?

La laisse fixe garde le chien près de vous en ville. La laisse rétractable laisse plus de liberté dans les parcs et les chemins, à condition de la bloquer à l'approche d'une route ou d'autres chiens.

- ${p("laisse-extensible-pour-chien-1-20-a-1-50-m", "Laisse extensible de 1,20 à 1,50 m")} : un compromis souple pour la ville.
- ${p("laisse-retractable-5-m-avec-lampe-et-distributeur-de-sacs", "Laisse rétractable 5 m avec lampe et distributeur de sacs")} : tout-en-un pour la promenade du soir.

## Contre la pluie

Un chien mouillé met longtemps à sécher, surtout s'il a le poil long. Un imperméable couvre le dos et limite la boue au retour.

- Petits chiens : ${p("impermeable-a-capuche-pour-chien-avec-bandes-reflechissantes", "imperméable à capuche avec bandes réfléchissantes")}.
- Chiens moyens et grands : ${p("poncho-impermeable-pour-chien-moyen-et-grand", "poncho imperméable")}.

Mesurez la longueur du dos (de la base du cou à la naissance de la queue) avant de choisir la taille, et vérifiez que le vêtement ne gêne pas la marche.

## Le geste citoyen

Ramasser les déjections est obligatoire dans la plupart des communes. Un distributeur accroché à la laisse évite d'oublier les sacs : ${p("distributeur-de-sacs-capsule-pour-laisse", "distributeur de sacs « capsule »")}.

Retrouvez tout l'équipement de promenade dans notre rayon [chiens](/categorie/animaux-chiens).`,
  },
  {
    slug: "voyager-en-voiture-avec-son-chien-ou-son-chat",
    title: "Voyager en voiture avec son chien ou son chat",
    excerpt: "Attache, sac ou caisse de transport : comment installer votre animal en voiture pour qu'il voyage calmement et sans vous distraire.",
    category: "animaux",
    tags: ["chien", "chat", "voiture", "transport"],
    seoTitle: "Voyager en voiture avec son chien ou son chat : nos conseils",
    seoDescription: "Attache de ceinture, sac ou caisse de transport : bien installer son animal en voiture et préparer le trajet.",
    coverProduct: "caisse-de-transport-pliable-et-demontable",
    coverAlt: "Caisse de transport pliable pour chien ou chat",
    content: `Un animal qui se déplace librement dans l'habitacle peut distraire le conducteur et être projeté en cas de freinage brusque. Quelques équipements simples permettent de l'installer correctement.

## Pour un chien : l'attache de ceinture

Une attache se fixe d'un côté au harnais (jamais au collier), de l'autre à la boucle de ceinture de la banquette arrière. Le chien peut s'asseoir ou se coucher, sans passer à l'avant.

- ${p("attache-de-ceinture-de-securite-pour-chien", "Attache de ceinture de sécurité pour chien")}
- ${p("ceinture-de-securite-reglable-pour-chien-motifs", "Ceinture de sécurité réglable")}, pour ajuster la longueur à la taille du chien.

Réglez la longueur pour qu'il ne puisse pas atteindre les sièges avant.

## Pour un chat ou un petit chien : le sac ou la caisse

Les chats voyagent mieux dans un espace fermé où ils se sentent à l'abri. Posez le sac ou la caisse sur le plancher arrière, ou attachez-le avec la ceinture.

- ${p("caisse-de-transport-pliable-et-demontable", "Caisse de transport pliable et démontable")} : rigide pendant le trajet, rangée à plat ensuite.
- ${p("sac-de-transport-pliable-pour-chat-43-34-45-cm", "Sac de transport pliable pour chat")} : léger, pratique aussi chez le vétérinaire.
- ${p("sac-a-dos-de-transport-extensible-pour-chat-et-petit-chien", "Sac à dos extensible")} : l'animal peut s'allonger pendant les pauses.

Habituez votre animal au sac quelques jours avant le départ : laissez-le ouvert à la maison avec une couverture qui porte son odeur.

## Préparer le trajet

- Faites une pause toutes les deux heures environ pour boire et se dégourdir les pattes, toujours en laisse sur les aires.
- Ne laissez jamais un animal seul dans une voiture au soleil : la température intérieure monte très vite.
- Évitez un repas copieux juste avant de partir si votre animal est sensible au mal des transports, et demandez conseil à votre vétérinaire si c'est le cas.

Tous nos équipements de voyage pour animaux sont dans le rayon [transport et sécurité](/categorie/animaux-transport-et-securite).`,
  },
  {
    slug: "checklist-randonnee-et-bivouac",
    title: "Randonnée et bivouac : la checklist pour un premier week-end réussi",
    excerpt: "Sac, éclairage, cuisine et confort : l'essentiel à emporter pour une première nuit en pleine nature, sans se surcharger.",
    category: "plein-air-et-voyage",
    tags: ["randonnée", "camping", "bivouac"],
    seoTitle: "Checklist randonnée et bivouac : l'essentiel pour débuter",
    seoDescription: "Le matériel indispensable pour un premier week-end de randonnée avec bivouac : sac, éclairage, cuisine, confort et protection contre l'eau.",
    coverProduct: "sac-a-dos-de-randonnee-40-l",
    coverAlt: "Sac à dos de randonnée de 40 litres",
    content: `Partir une nuit en randonnée ne demande pas un matériel d'expédition. L'important est de bien choisir quelques pièces légères et polyvalentes. Vérifiez toujours la réglementation du bivouac là où vous allez : elle varie selon les parcs et les communes.

## 1. Le sac à dos

Pour un week-end, un volume de 30 à 45 litres suffit généralement. Réglez la ceinture pour que le poids repose sur les hanches plutôt que sur les épaules.

- ${p("sac-a-dos-de-randonnee-40-l", "Sac à dos de randonnée 40 L")}
- ${p("sac-a-dos-de-randonnee-impermeable-grande-capacite", "Sac à dos imperméable grande capacité")} si vous emportez plus de matériel.

## 2. Garder l'essentiel au sec

Un sac étanche protège vêtements de rechange, papiers et téléphone en cas d'averse ou de passage de rivière : ${p("sac-etanche-flottant-15-l", "sac étanche flottant 15 L")}.

## 3. L'éclairage

Prévoyez une source de lumière par personne. Les modèles rechargeables évitent les piles et se rechargent sur une batterie externe.

- ${p("lanterne-de-camping-telescopique-pliable", "Lanterne de camping télescopique pliable")} : compacte dans le sac.
- ${p("lanterne-de-camping-rechargeable-avec-guirlande-de-10-m", "Lanterne rechargeable avec guirlande de 10 m")} : pour éclairer le campement.

## 4. La cuisine

Une popote légère suffit pour réchauffer un plat ou faire un thé. Le réchaud et le combustible ne sont pas fournis : respectez les interdictions de feu, fréquentes en été.

- ${p("popote-de-camping-ultralegere-en-aluminium", "Popote de camping ultralégère")}
- ${p("set-de-casseroles-de-camping-en-aluminium-dur", "Set de casseroles en aluminium dur")} pour un camping à plusieurs.

## 5. Le confort de la nuit

Un oreiller gonflable prend très peu de place et améliore nettement le sommeil : ${p("oreiller-de-camping-gonflable-12-cm", "oreiller de camping gonflable")}. Au campement, un siège léger évite de s'asseoir sur un sol humide : ${p("tabouret-pliant-de-camping-en-aluminium", "tabouret pliant en aluminium")}.

## À ne pas oublier

Trousse de premiers secours, eau en quantité suffisante, carte ou trace GPS, vêtement chaud même en été et sac pour rapporter vos déchets.

Tout le matériel est dans le rayon [randonnée et camping](/categorie/sport-randonnee-et-camping).`,
  },
  {
    slug: "bien-dormir-pendant-un-long-trajet",
    title: "Bien voyager sur un long trajet : coussin, rangement et petits accessoires",
    excerpt: "Train de nuit, vol long-courrier ou covoiturage : choisir son coussin de voyage et organiser son bagage pour arriver plus reposé.",
    category: "plein-air-et-voyage",
    tags: ["voyage", "avion", "train"],
    seoTitle: "Long trajet : bien choisir son coussin de voyage et ses accessoires",
    seoDescription: "Coussin gonflable ou à mémoire de forme, masque, sacs de compression et porte-documents : nos conseils pour voyager plus confortablement.",
    coverProduct: "kit-de-voyage-coussin-de-cou-masque-et-bouchons-d-oreilles",
    coverAlt: "Kit de voyage avec coussin de cou, masque et bouchons d'oreilles",
    content: `Sur un long trajet, quelques accessoires bien choisis font la différence entre un voyage pénible et un voyage où l'on arrive reposé.

## Quel coussin de voyage choisir ?

**Gonflable** : il se replie dans une poche quand on ne s'en sert pas, idéal si vous voyagez avec un petit bagage.
- ${p("coussin-de-voyage-gonflable-en-u", "Coussin de voyage gonflable en U")}
- ${p("oreiller-gonflable-de-voyage-et-de-camping", "Oreiller gonflable de voyage et de camping")}, qui sert aussi en bivouac.

**Mousse à mémoire de forme** : plus encombrant, mais plus enveloppant pour dormir plusieurs heures.
- ${p("coussin-cervical-en-u-en-mousse-a-memoire-de-forme", "Coussin cervical en U à mémoire de forme")}
- ${p("coussin-de-voyage-en-mousse-a-memoire-de-forme-avec-capuche", "Coussin à mémoire de forme avec capuche")}, pour s'isoler de la lumière.

**Torsadable** : il se plie selon la position, contre la vitre ou sur l'accoudoir : ${p("coussin-de-voyage-torsadable-multi-positions", "coussin de voyage torsadable")}.

Si vous voulez tout réunir, le ${p("kit-de-voyage-coussin-de-cou-masque-et-bouchons-d-oreilles", "kit coussin, masque et bouchons d'oreilles")} couvre l'essentiel.

## Un bagage mieux organisé

- Les ${p("set-de-sacs-de-compression-pour-valise", "sacs de compression pour valise")} séparent les vêtements propres et sales et réduisent leur volume.
- Un ${p("porte-documents-de-voyage-multifonction", "porte-documents de voyage")} garde passeport, billets et cartes au même endroit.
- Une ${p("etiquette-de-bagage-en-cuir", "étiquette de bagage")} facilite l'identification de votre valise sur le tapis.

## S'hydrater

L'air est sec en avion comme en train. Une gourde réutilisable, à remplir après le contrôle de sécurité, évite d'acheter des bouteilles : ${p("gourde-inox-550-ml-avec-stickers-et-bracelet", "gourde inox 550 ml")}.

Découvrez tous nos accessoires dans le rayon [voyage](/categorie/quotidien-voyage).`,
  },
  {
    slug: "organiser-sa-cuisine-epices-ustensiles",
    title: "Organiser sa cuisine : épices, ustensiles et petits outils malins",
    excerpt: "Des rangements simples et quelques ustensiles bien choisis pour cuisiner plus vite au quotidien, même dans une petite cuisine.",
    category: "maison",
    tags: ["cuisine", "rangement"],
    seoTitle: "Organiser sa cuisine : rangement des épices et ustensiles utiles",
    seoDescription: "Étagère à épices, ustensiles en bois, hachoirs manuels : nos idées pour une cuisine mieux rangée et plus pratique au quotidien.",
    coverProduct: "etagere-a-epices-3-niveaux",
    coverAlt: "Étagère à épices à trois niveaux",
    content: `Dans une cuisine bien rangée, on retrouve chaque chose sans chercher et on cuisine plus volontiers. Voici quelques idées simples, valables aussi pour les petites surfaces.

## Les épices à portée de main

Les épices s'entassent vite au fond d'un placard. Une étagère à gradins permet de lire chaque étiquette d'un coup d'œil.

- ${p("etagere-a-epices-3-niveaux", "Étagère à épices 3 niveaux")}, à poser sur le plan de travail ou dans un placard.
- ${p("etagere-a-epices-murale-en-aluminium", "Étagère à épices murale")}, pour libérer le plan de travail.

Rangez-les à l'abri de la chaleur directe des plaques et de la lumière, et classez-les par usage : pâtisserie, plats mijotés, grillades.

## Des ustensiles qui ne rayent pas

Les spatules en bois ou en bambou respectent les revêtements antiadhésifs.

- ${p("set-de-spatules-de-cuisine-en-bambou", "Set de spatules en bambou")}
- ${p("set-de-9-ustensiles-de-cuisine-a-manche-en-bois", "Set de 9 ustensiles à manche en bois")}, pour s'équiper en une fois.

Un pot posé près de la cuisinière garde les ustensiles du quotidien sous la main ; les autres peuvent rester dans un tiroir.

## Gagner du temps à la préparation

Émincer oignons, ail et herbes est souvent l'étape la plus longue. Un hachoir manuel accélère le travail sans prise électrique.

- ${p("hachoir-manuel-a-tirette-485-ml", "Hachoir manuel à tirette")}
- ${p("hachoir-a-herbes-manuel-en-acier-inoxydable", "Hachoir à herbes en inox")}
- ${p("coupe-legumes-multifonction-set-de-11-pieces", "Coupe-légumes multifonction 11 pièces")}

Attention aux lames : rangez-les dans leur boîte et nettoyez-les avec une brosse plutôt qu'à mains nues.

## Doser l'huile

Un vaporisateur répartit une fine couche d'huile sur une poêle ou une salade : ${p("vaporisateur-d-huile-en-verre-borosilicate", "vaporisateur d'huile en verre")}.

Retrouvez tous ces produits dans le rayon [cuisine](/categorie/maison-cuisine-et-accessoires).`,
  },
  {
    slug: "caisse-a-outils-de-base-pour-la-maison",
    title: "La caisse à outils de base pour les petits travaux de la maison",
    excerpt: "Montage de meubles, réparations, électronique : quels tournevis et quelle visseuse choisir pour faire face aux petits travaux courants.",
    category: "maison",
    tags: ["bricolage", "outils"],
    seoTitle: "Caisse à outils de base : quels tournevis et quelle visseuse choisir",
    seoDescription: "Tournevis à cliquet, coffret de précision, visseuse sans fil : l'outillage de base pour monter un meuble ou réparer un petit appareil.",
    coverProduct: "coffret-de-24-tournevis-et-embouts",
    coverAlt: "Coffret de tournevis et d'embouts",
    content: `Monter un meuble, resserrer une poignée, changer les piles d'un jouet : la plupart des petits travaux se font avec quelques outils bien choisis.

## Le tournevis à embouts : la base

Un tournevis à cliquet avec embouts interchangeables remplace une dizaine de tournevis classiques. Le cliquet permet de visser sans relâcher la prise.

- ${p("tournevis-a-cliquet-avec-30-embouts", "Tournevis à cliquet avec 30 embouts")}
- ${p("tournevis-a-cliquet-avec-embouts-torx-plats-et-cruciformes", "Tournevis à cliquet avec embouts Torx, plats et cruciformes")}

Vérifiez que vous disposez des empreintes courantes : cruciforme (PH et PZ), plat, Torx et six pans.

## Pour l'électronique et les petites vis

Lunettes, manettes de jeu, ordinateurs : ces vis minuscules demandent des embouts de précision.

- ${p("coffret-de-tournevis-de-precision-en-acier-s2", "Coffret de tournevis de précision en acier S2")}
- ${p("coffret-de-tournevis-de-precision-152-en-1", "Coffret de précision 152 en 1")}, pour les empreintes plus rares.

Débranchez toujours un appareil et retirez sa batterie avant de l'ouvrir.

## Quand passer à l'électrique ?

Si vous montez régulièrement des meubles en kit, une visseuse sans fil fait gagner beaucoup de temps et d'effort au poignet.

- ${p("tournevis-electrique-rechargeable", "Tournevis électrique rechargeable")} : compact, pour les vissages courants.
- ${p("visseuse-sans-fil-avec-coffret-d-embouts", "Visseuse sans fil avec coffret d'embouts")} : plus de couple pour les meubles.

Terminez le serrage à la main sur les panneaux de particules : un serrage trop fort abîme le filetage.

## Ranger ses outils

Un coffret qui donne une place à chaque embout évite d'en perdre : ${p("coffret-de-24-tournevis-et-embouts", "coffret de 24 tournevis et embouts")}.

Tout l'outillage est dans le rayon [outillage à main](/categorie/bricolage-outillage-a-main).`,
  },
  {
    slug: "amenager-un-bureau-agreable-a-la-maison",
    title: "Aménager un coin bureau agréable à la maison",
    excerpt: "Hauteur d'écran, rangement des fournitures et carnet de notes : des idées simples pour un espace de travail plus confortable.",
    category: "bureau-et-organisation",
    tags: ["bureau", "télétravail", "organisation"],
    seoTitle: "Aménager un coin bureau agréable à la maison",
    seoDescription: "Rehausser son ordinateur portable, ranger ses fournitures et garder ses idées dans un carnet : nos conseils pour un bureau à la maison.",
    coverProduct: "pot-a-crayons-en-bois-massif",
    coverAlt: "Pot à crayons en bois massif sur un bureau",
    content: `Pas besoin d'une pièce dédiée pour bien travailler chez soi. Un coin bien pensé et dégagé aide à se concentrer et à séparer temps de travail et temps personnel.

## L'ordinateur portable à bonne hauteur

Sur un portable posé à plat, on baisse la tête pendant des heures. Rehausser l'écran pour que le haut soit à peu près à hauteur des yeux rend la position plus confortable, surtout avec un clavier séparé. Pour travailler depuis le canapé, un ${p("coussin-support-pour-ordinateur-portable", "coussin support pour ordinateur portable")} offre une surface stable sur les genoux.

## Un plan de travail dégagé

Moins il y a d'objets sur le bureau, plus il est facile de s'y mettre. Regroupez stylos, ciseaux et surligneurs dans un seul contenant.

- ${p("pot-a-crayons-en-bois-massif", "Pot à crayons en bois massif")}
- ${p("pot-a-crayons-en-pierre-reconstituee", "Pot à crayons en pierre reconstituée")}

Gardez sur le bureau ce qui sert chaque jour et rangez le reste.

## Noter ses idées sur papier

Un carnet reste pratique pour les listes de tâches, les notes de réunion ou les croquis.

- ${p("carnet-de-voyage-rechargeable-en-cuir", "Carnet rechargeable en cuir")} : on remplace les feuilles et on garde la couverture.
- ${p("cahier-a-spirale-a-couverture-transparente", "Cahier à spirale")} : il s'ouvre à plat pour écrire confortablement.

## Une touche personnelle

Un objet décoratif rend le coin bureau plus accueillant. Le ${p("calendrier-perpetuel-decoratif-l-arbre-du-temps", "calendrier perpétuel « L'arbre du temps »")} est à la fois utile et décoratif.

Retrouvez ces articles dans le rayon [bureau et papeterie](/categorie/quotidien-bureau-et-papeterie).`,
  },
];

export type EditorialResult = { slug: string; status: "created" | "updated" | "unchanged" | "blocked"; reason?: string };

/**
 * Crée (ou met à jour si `refresh`) les articles éditoriaux. Un article dont un produit cité n'est pas
 * publié reste bloqué. `publish` publie immédiatement ; sinon les articles restent en brouillon.
 * Un article modifié depuis l'admin (sans l'étiquette « editorial ») n'est jamais écrasé.
 */
export async function applyEditorialPosts(opts: { publish: boolean; refresh?: boolean; now?: Date }): Promise<EditorialResult[]> {
  const now = opts.now ?? new Date();
  const cats = new Map<string, string>();
  for (const c of EDITORIAL_CATEGORIES) {
    const row = await db.blogCategory.upsert({ where: { slug: c.slug }, create: c, update: {} });
    cats.set(c.slug, row.id);
  }
  const out: EditorialResult[] = [];
  for (const post of EDITORIAL_POSTS) {
    const cited = productSlugsInContent(post.content);
    const live = await db.product.findMany({ where: { slug: { in: [...cited, post.coverProduct] }, status: "PUBLISHED", deletedAt: null }, select: { slug: true, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } });
    const missing = [...new Set([...cited, post.coverProduct])].filter((s) => !live.some((l) => l.slug === s));
    if (missing.length) { out.push({ slug: post.slug, status: "blocked", reason: `produits non publiés : ${missing.join(", ")}` }); continue; }
    const coverUrl = live.find((l) => l.slug === post.coverProduct)?.images[0]?.url ?? null;
    const existing = await db.blogPost.findUnique({ where: { slug: post.slug }, select: { id: true, tags: true, seoId: true, status: true } });
    if (existing && (!opts.refresh || !existing.tags.includes("editorial"))) { out.push({ slug: post.slug, status: "unchanged" }); continue; }
    const seo = { title: post.seoTitle, description: post.seoDescription, ogImageUrl: coverUrl };
    const data = {
      title: post.title, excerpt: post.excerpt, content: post.content, coverUrl, coverAlt: post.coverAlt,
      categoryId: cats.get(post.category) ?? null, tags: [...post.tags, "editorial"],
      ...(opts.publish ? { status: "PUBLISHED" as const, publishAt: now } : existing ? {} : { status: "DRAFT" as const }),
    };
    const seoId = existing?.seoId
      ? (await db.seoMetadata.update({ where: { id: existing.seoId }, data: seo })).id
      : (await db.seoMetadata.create({ data: seo })).id;
    if (existing) {
      await db.blogPost.update({ where: { id: existing.id }, data: { ...data, seoId } });
      out.push({ slug: post.slug, status: "updated" });
    } else {
      await db.blogPost.create({ data: { ...data, slug: post.slug, seoId } });
      out.push({ slug: post.slug, status: "created" });
    }
  }
  return out;
}
