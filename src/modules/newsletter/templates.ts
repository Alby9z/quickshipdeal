import type { CampaignKind } from "./selection";

/**
 * Modèles de newsletter réutilisables. Un modèle fixe la sélection automatique de départ, l'ordre des
 * blocs et des textes proposés : tout reste modifiable campagne par campagne. Aucun prix ni avantage
 * n'est écrit ici : produits, promotions, codes et livraison offerte viennent toujours de la base.
 */
export type SectionKey = "products" | "selection" | "offers";

export type NewsletterTemplate = {
  label: string;
  description: string;
  kind: CampaignKind;
  banner: BrandBanner;
  order: SectionKey[];
  subject: string;
  preheader: string;
  heroTitle: string;
  heroText: string;
  heroCtaLabel: string;
  productsTitle: string;
  selectionTitle: string;
  closingTitle: string;
  closingText: string;
};

export const BRAND_BANNERS = {
  nouveautes: { label: "Nouveautés et arrivages", file: "/newsletter/banniere-nouveautes.jpg", alt: "Nouveautés et arrivages QuickShipDeals" },
  promotions: { label: "Offres du moment", file: "/newsletter/banniere-promotions.jpg", alt: "Offres du moment QuickShipDeals" },
  selection: { label: "La sélection", file: "/newsletter/banniere-selection.jpg", alt: "La sélection QuickShipDeals" },
  saison: { label: "Temps forts de la saison", file: "/newsletter/banniere-saison.jpg", alt: "Temps forts de la saison QuickShipDeals" },
} as const;
export type BrandBanner = keyof typeof BRAND_BANNERS;

export const NEWSLETTER_TEMPLATES = {
  nouveautes: {
    label: "Nouveautés et arrivages",
    description: "Derniers produits publiés, disponibles et avec photo, puis la sélection et les offres en cours.",
    kind: "new_published",
    banner: "nouveautes",
    order: ["products", "selection", "offers"],
    subject: "Les nouveautés de la semaine sont arrivées",
    preheader: "Découvrez les derniers produits ajoutés sur QuickShipDeals.",
    heroTitle: "Nouveautés et arrivages",
    heroText: "Notre catalogue s'enrichit chaque semaine. Voici les produits qui viennent d'arriver sur la boutique, sélectionnés pour vous.",
    heroCtaLabel: "Découvrir la boutique",
    productsTitle: "Derniers arrivages",
    selectionTitle: "Sélection du moment",
    closingTitle: "Encore plus de nouveautés",
    closingText: "Retrouvez tous les produits ajoutés récemment sur QuickShipDeals.",
  },
  promotions: {
    label: "Promotions et offres spéciales",
    description: "Produits actuellement en promotion (prix barré réglementaire), offres et codes actifs.",
    kind: "promotions",
    banner: "promotions",
    order: ["offers", "products", "selection"],
    subject: "Vos offres du moment sur QuickShipDeals",
    preheader: "Les promotions en cours, dans la limite des stocks disponibles.",
    heroTitle: "Les offres du moment",
    heroText: "Profitez des promotions actuellement en cours sur la boutique. Prix et conditions valables à la date d'envoi.",
    heroCtaLabel: "Voir les promotions",
    productsTitle: "Produits en promotion",
    selectionTitle: "À découvrir aussi",
    closingTitle: "Toutes les offres en un coup d'œil",
    closingText: "Retrouvez l'ensemble des promotions en cours sur QuickShipDeals.",
  },
  selection: {
    label: "Sélection de produits",
    description: "Sélection éditoriale : produits choisis dans le catalogue et univers mis en avant.",
    kind: "trending",
    banner: "selection",
    order: ["selection", "products", "offers"],
    subject: "Notre sélection du moment",
    preheader: "Nos coups de cœur, choisis dans le catalogue QuickShipDeals.",
    heroTitle: "Notre sélection du moment",
    heroText: "Des produits pratiques et utiles au quotidien, choisis par notre équipe parmi tout le catalogue.",
    heroCtaLabel: "Découvrir la boutique",
    productsTitle: "Nos coups de cœur",
    selectionTitle: "Univers à explorer",
    closingTitle: "Trouvez votre bonheur",
    closingText: "Parcourez toutes les catégories de QuickShipDeals.",
  },
  saison: {
    label: "Saison et événements commerciaux",
    description: "Temps forts (fêtes, rentrée, soldes…) : message de saison, produits et offres associés.",
    kind: "custom",
    banner: "saison",
    order: ["selection", "offers", "products"],
    subject: "Les temps forts de la saison",
    preheader: "Idées et produits du moment pour préparer la saison.",
    heroTitle: "Les temps forts de la saison",
    heroText: "Idées cadeaux, essentiels du moment et offres en cours : préparez la saison avec QuickShipDeals.",
    heroCtaLabel: "Découvrir la boutique",
    productsTitle: "Idées du moment",
    selectionTitle: "Notre sélection de saison",
    closingTitle: "Préparez la saison sereinement",
    closingText: "Toutes nos idées et nouveautés vous attendent sur QuickShipDeals.",
  },
} as const satisfies Record<string, NewsletterTemplate>;
export type TemplateKey = keyof typeof NEWSLETTER_TEMPLATES;

export function templateOf(key: string | null | undefined): NewsletterTemplate {
  return NEWSLETTER_TEMPLATES[(key ?? "") as TemplateKey] ?? NEWSLETTER_TEMPLATES.nouveautes;
}

/** Bannière : brand:<clé> | product:<id> | url:<https://…>. Renvoie la forme normalisée ou null si invalide. */
export function parseHeroImage(v: string | null | undefined): { type: "brand"; key: BrandBanner } | { type: "product"; id: string } | { type: "url"; url: string } | { type: "none" } {
  const s = (v ?? "").trim();
  if (!s || s === "none") return { type: "none" };
  if (s.startsWith("brand:") && s.slice(6) in BRAND_BANNERS) return { type: "brand", key: s.slice(6) as BrandBanner };
  if (s.startsWith("product:") && s.length > 8) return { type: "product", id: s.slice(8) };
  if (s.startsWith("url:")) {
    try {
      const u = new URL(s.slice(4));
      if (u.protocol === "https:") return { type: "url", url: u.toString() };
    } catch {
      /* URL invalide : pas de bannière */
    }
  }
  return { type: "none" };
}
