import "server-only";
import { db } from "@/lib/db";
import { requireCjSupplier } from "./cj";

/**
 * Correspondances PROPOSÉES entre l'arbre réel des catégories CJ (lu sur l'API le 01/12/2026)
 * et les sous-catégories de la boutique (slugs de prisma/seed-data/categories.ts).
 *
 * Règles :
 * - on ne propose que ce qui correspond clairement à un univers de la boutique ;
 * - les vêtements, chaussures, pièces détachées, téléphones et ordinateurs eux-mêmes
 *   restent volontairement non reliés (hors du périmètre de la boutique) ;
 * - quand une branche CJ mélange des produits hors périmètre (ex. « Home Storage » contient
 *   « Adult Wellness »), on relie les sous-catégories une à une plutôt que la branche entière ;
 * - l'application ne remplit que les lignes encore « non reliées » : un choix de l'administrateur
 *   n'est jamais écrasé, et tout reste modifiable ensuite.
 */
const P = " › ";
const map = (prefix: string, entries: Record<string, string>) =>
  Object.fromEntries(Object.entries(entries).map(([k, v]) => [k ? `${prefix}${P}${k}` : prefix, v]));

export const CJ_CATEGORY_SUGGESTIONS: Record<string, string> = {
  // Animaux
  ...map("Pet Supplies", {
    "Pet Toys": "animaux-accessoires-et-jouets",
    "Pet Drinking & Feeding": "animaux-alimentation-et-accessoires",
    "Pet Outdoor Supplies": "animaux-transport-et-securite",
    "Bird Supplies": "animaux-accessoires-et-jouets",
    "Fish & Aquatic Pets": "animaux-accessoires-et-jouets",
    "Pet Apparels": "animaux-accessoires-et-jouets",
    "Pet Collars, Harnesses & Accessories": "animaux-transport-et-securite",
    "Pet Groomings": "animaux-toilettage-et-entretien",
    "Pet Furnitures": "animaux-couchages-et-confort",
    "Pet Furnitures › Cat Scratching Posts": "animaux-chats",
    "Pet Furnitures › Cat Trees & Condos": "animaux-chats",
    "Pet Bedding": "animaux-couchages-et-confort",
  }),
  // Maison, décoration et rangement
  ...map("Home, Garden & Furniture", {
    "Home Textiles": "maison-decoration-interieure",
    "Home Textiles › Towels": "maison-salle-de-bain",
    "Arts, Crafts & Sewing": "maison-decoration-interieure",
    "Festive & Party Supplies": "maison-decoration-interieure",
    "Kitchen, Dining & Bar": "maison-cuisine-et-accessoires",
    "Home Storage › Storage Bags & Cases & Boxes": "maison-rangement-et-organisation",
    "Home Storage › Kitchen Storage": "maison-cuisine-et-accessoires",
    "Home Storage › Home Office Storage": "maison-rangement-et-organisation",
    "Home Storage › Clothing & Wardrobe Storage": "maison-rangement-et-organisation",
    "Home Storage › Bathroom Storage": "maison-salle-de-bain",
    "Home Storage › Storage Bottles & Jars": "maison-rangement-et-organisation",
    "Home Storage › Furniture": "maison-mobilier-et-accessoires",
    "Home Storage › Stationeries": "quotidien-bureau-et-papeterie",
    "Musical Instruments": "sport-loisirs-et-detente",
  }),
  ...map("Home Improvement", {
    "LED Lighting": "maison-eclairage",
    "Indoor Lighting": "maison-eclairage",
    "Outdoor Lighting": "maison-jardin-et-exterieur",
    "Outdoor Lighting › Flashlights & Torches": "sport-randonnee-et-camping",
    "Tools › Garden Tools": "maison-jardin-et-exterieur",
    "Tools › Hand Tools": "quotidien-objets-pratiques",
    "Tools › Tool Sets": "quotidien-objets-pratiques",
    "Tools › Tools Storage": "maison-rangement-et-organisation",
    "Tools › Measurement & Analysis": "quotidien-objets-pratiques",
    "Home Appliances › Personal Care Appliances": "beaute-accessoires-beaute",
    "Home Appliances › Cleaning Appliances": "maison-rangement-et-organisation",
    "Home Appliances › Kitchen Appliances": "maison-cuisine-et-accessoires",
  }),
  // Beauté et bien-être
  ...map("Health, Beauty & Hair", {
    "Nail Art & Tools": "beaute-accessoires-beaute",
    "Food & Health": "beaute-bien-etre-et-relaxation",
    "Hair & Accessories": "beaute-accessoires-cheveux",
    "Synthetic Hair": "beaute-accessoires-cheveux",
    "Hair Weaves": "beaute-accessoires-cheveux",
    "Wigs & Extensions": "beaute-accessoires-cheveux",
    "Skin Care": "beaute-soin-et-hygiene",
    "Skin Care › Essential Oil": "beaute-bien-etre-et-relaxation",
    "Makeup": "beaute-accessoires-beaute",
    "Beauty Tools": "beaute-accessoires-beaute",
    "Beauty Tools › Straightening Irons": "beaute-accessoires-cheveux",
    "Beauty Tools › Curling Iron": "beaute-accessoires-cheveux",
  }),
  // Mode et accessoires
  ...map("Jewelry & Watches", {
    "Wedding & Engagement": "mode-bijoux",
    "Fashion Jewelry": "mode-bijoux",
    "Fashion Jewelry › Keychains": "quotidien-objets-pratiques",
    "Fashion Jewelry › Pocket Watches": "mode-montres",
    "Fine Jewelry": "mode-bijoux",
    "Men's Watches": "mode-montres",
    "Women's Watches": "mode-montres",
  }),
  ...map("Women's Clothing", {
    "Accessories › Scarves & Wraps": "mode-chapeaux-echarpes-et-gants",
    "Accessories › Woman Gloves & Mittens": "mode-chapeaux-echarpes-et-gants",
    "Accessories › Woman Hats & Caps": "mode-chapeaux-echarpes-et-gants",
    "Accessories › Belts & Cummerbunds": "mode-ceintures-et-petite-maroquinerie",
    "Accessories › Eyewear & Accessories": "mode-lunettes-de-soleil",
  }),
  ...map("Men's Clothing", {
    "Accessories › Scarves": "mode-chapeaux-echarpes-et-gants",
    "Accessories › Man Gloves & Mittens": "mode-chapeaux-echarpes-et-gants",
    "Accessories › Skullies & Beanies": "mode-chapeaux-echarpes-et-gants",
    "Accessories › Belts": "mode-ceintures-et-petite-maroquinerie",
    "Hats & Caps": "mode-chapeaux-echarpes-et-gants",
  }),
  ...map("Bags & Shoes", {
    "Men's Luggage & Bags": "mode-sacs-et-bagagerie",
    "Men's Luggage & Bags › Man Wallets": "mode-ceintures-et-petite-maroquinerie",
    "Men's Luggage & Bags › Luggage & Travel Bags": "quotidien-voyage",
    "Women's Luggage & Bags": "mode-sacs-et-bagagerie",
    "Women's Luggage & Bags › Woman Wallets": "mode-ceintures-et-petite-maroquinerie",
  }),
  // Jouets, bébé et enfants
  ...map("Toys, Kids & Babies", {
    "Toys & Hobbies": "enfants-jeux-et-loisirs",
    "Toys & Hobbies › Blocks": "enfants-jouets-educatifs",
    "Shoes & Bags › School Bags": "enfants-accessoires-pour-enfants",
    "Shoes & Bags › Kids Wallets": "enfants-accessoires-pour-enfants",
    "Baby & Mother": "enfants-accessoires-pour-bebe",
    "Baby Clothing › Baby Accessories": "enfants-accessoires-pour-bebe",
  }),
  // Activités, sport et plein air
  ...map("Sports & Outdoors", {
    "Other Sports Equipment › Fitness & Bodybuilding": "sport-fitness-et-musculation",
    "Other Sports Equipment › Camping & Hiking": "sport-randonnee-et-camping",
    "Other Sports Equipment › Skiing & Snowboarding": "sport-accessoires-de-sport",
    "Other Sports Equipment › Golf": "sport-accessoires-de-sport",
    "Other Sports Equipment › Musical Instruments": "sport-loisirs-et-detente",
    "Swimming › Swimming Goggles": "sport-accessoires-de-sport",
    "Swimming › Inflatable Raft": "sport-activites-exterieures",
    "Cycling": "sport-cyclisme-et-mobilite",
    "Sportswear › Sports Accessories": "sport-accessoires-de-sport",
    "Sportswear › Sports Bags": "sport-accessoires-de-sport",
    "Fishing": "sport-activites-exterieures",
  }),
  // High-tech et accessoires
  ...map("Consumer Electronics", {
    "Accessories & Parts": "high-tech-accessoires-informatiques",
    "Home Audio & Video": "high-tech-audio-et-accessoires",
    "Smart Electronics": "high-tech-accessoires-connectes",
    "Camera & Photo": "high-tech-gadgets-electroniques",
    "Video Games": "high-tech-gadgets-electroniques",
    "Portable Audio & Video": "high-tech-audio-et-accessoires",
  }),
  ...map("Phones & Accessories", {
    "Mobile Phone Accessories": "high-tech-accessoires-telephones",
    "Cases & Covers": "high-tech-accessoires-telephones",
  }),
  ...map("Computer & Office", {
    "Office Electronics › Office & School Supplies": "quotidien-bureau-et-papeterie",
    "Office Electronics › Computer Tablet Accessories": "high-tech-accessoires-informatiques",
    "Storage Devices": "high-tech-accessoires-informatiques",
    "Tablet & Laptop Accessories": "high-tech-accessoires-informatiques",
    "Networking": "high-tech-accessoires-informatiques",
    "Security & Protection › Alarm & Sensor": "high-tech-accessoires-connectes",
    "Security & Protection › Surveillance Products": "high-tech-accessoires-connectes",
  }),
  // Accessoires du quotidien
  ...map("Automobiles & Motorcycles", {
    "Exterior Accessories": "quotidien-accessoires-auto",
    "Interior Accessories": "quotidien-accessoires-auto",
    "Tools, Maintenance & Care": "quotidien-accessoires-auto",
    "Car Electronics": "quotidien-accessoires-auto",
  }),
};

/**
 * Applique les correspondances proposées aux catégories CJ importées ENCORE NON RELIÉES.
 * Les lignes déjà reliées (choix de l'administrateur) ne sont jamais modifiées.
 */
export async function applyCjCategorySuggestions(supplierId: string) {
  await requireCjSupplier(supplierId);
  const slugs = [...new Set(Object.values(CJ_CATEGORY_SUGGESTIONS))];
  const shopCats = await db.category.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true } });
  const idBySlug = new Map(shopCats.map((c) => [c.slug, c.id]));
  const rows = await db.supplierCategoryMap.findMany({ where: { supplierId, categoryId: null }, select: { id: true, path: true } });
  const updates = rows.flatMap((r) => {
    const slug = CJ_CATEGORY_SUGGESTIONS[r.path];
    const categoryId = slug ? idBySlug.get(slug) : undefined;
    return categoryId ? [{ id: r.id, categoryId }] : [];
  });
  for (let i = 0; i < updates.length; i += 100) {
    await db.$transaction(updates.slice(i, i + 100).map((u) => db.supplierCategoryMap.update({ where: { id: u.id }, data: { categoryId: u.categoryId } })));
  }
  return { applied: updates.length, missingShopCategories: slugs.filter((s) => !idBySlug.has(s)) };
}
