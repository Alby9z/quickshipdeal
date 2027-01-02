import { z } from "zod";
import { cache } from "react";
import { db } from "@/lib/db";

/**
 * Réglages administrables stockés dans AppSetting (clé → JSON validé par Zod).
 * Aucune information légale n'est inventée : un champ vide reste vide et est signalé.
 */
const socialUrl = z.string().default("").refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), "Adresse de réseau social invalide : elle doit commencer par https://");

export const businessSchema = z.object({
  legalName: z.string().default(""),
  tradeName: z.string().default("QuickShipDeals"),
  legalForm: z.string().default(""),
  siren: z.string().default(""),
  siret: z.string().default(""),
  rcs: z.string().default(""),
  euid: z.string().default(""),
  apeCode: z.string().default(""),
  registeredAddress: z.string().default(""),
  contactAddress: z.string().default(""),
  returnAddress: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  vatNumber: z.string().default(""),
  publicationDirector: z.string().default(""),
  hostName: z.string().default(""),
  hostAddress: z.string().default(""),
  mediatorName: z.string().default(""),
  mediatorUrl: z.string().default(""),
  createdOn: z.string().default(""),
  /** Réseaux sociaux officiels (https://…) : affichés dans le pied des newsletters seulement s'ils sont renseignés. */
  facebookUrl: socialUrl,
  instagramUrl: socialUrl,
  tiktokUrl: socialUrl,
  pinterestUrl: socialUrl,
  youtubeUrl: socialUrl,
});
export type BusinessSettings = z.infer<typeof businessSchema>;

export const taxSchema = z.object({
  /** UNCONFIGURED : à choisir par l'administrateur. FRANCHISE : art. 293 B du CGI. STANDARD : TVA collectée. */
  vatMode: z.enum(["UNCONFIGURED", "FRANCHISE", "STANDARD"]).default("UNCONFIGURED"),
  defaultVatRateBps: z.number().int().min(0).max(10000).default(2000),
});
export type TaxSettings = z.infer<typeof taxSchema>;

const VAT_LABEL = { UNCONFIGURED: "non choisi", FRANCHISE: "franchise en base", STANDARD: "TVA collectée" } as const;

/**
 * Garde-fou du changement de régime de TVA : il modifie le calcul de tous les prix TTC, des factures et des
 * révisions de prix. Il exige donc une confirmation écrite (« CONFIRMER ») et, en TVA collectée, le numéro
 * de TVA intracommunautaire. Renvoie le message d'erreur, ou null si le changement est accepté.
 */
export function vatModeChangeError(current: TaxSettings["vatMode"], next: TaxSettings["vatMode"], vatNumber: string, confirmation: string) {
  if (current === next) return null;
  if (next === "STANDARD" && !vatNumber.trim()) return "Renseignez d'abord le numéro de TVA intracommunautaire (Informations légales) avant de passer en TVA collectée.";
  if (confirmation.trim().toUpperCase() !== "CONFIRMER") {
    return `Changement de régime (${VAT_LABEL[current]} → ${VAT_LABEL[next]}) : il modifie le calcul des prix TTC et des factures. Tapez CONFIRMER après validation par votre comptable.`;
  }
  return null;
}

export const storeSchema = z.object({
  currency: z.string().default("EUR"),
  lowStockThreshold: z.number().int().min(0).default(3),
  orderPrefix: z.string().default("QSD"),
  invoicePrefix: z.string().default("F"),
  returnWindowDays: z.number().int().min(14).default(14),
  allowGuestCheckout: z.boolean().default(true),
  abandonedCartEnabled: z.boolean().default(false),
  abandonedCartDelayHours: z.number().int().min(1).default(24),
  termsVersion: z.string().default("brouillon"),
  maintenanceBanner: z.string().default(""),
});
export type StoreSettings = z.infer<typeof storeSchema>;

/** Réglages CJdropshipping. Le taux USD → EUR est saisi par l'administrateur : aucun taux n'est inventé. */
export const cjSchema = z.object({
  usdToEurRate: z.number().positive().max(10).nullable().default(null),
  rateUpdatedAt: z.string().nullable().default(null),
  /** Mise à jour automatique du taux (BCE, voir modules/suppliers/fx-rate.ts). Désactivée : taux saisi à la main. */
  rateAuto: z.boolean().default(true),
  /** Taux remplacé lors de la dernière mise à jour : distingue un effet de change d'une vraie hausse CJ. */
  previousUsdToEurRate: z.number().positive().max(10).nullable().default(null),
  /** Origine du taux en place (« saisie manuelle » ou « BCE ... du AAAA-MM-JJ »). */
  rateSource: z.string().nullable().default(null),
  rateCheckedAt: z.string().nullable().default(null),
  rateLastError: z.string().nullable().default(null),
  rateAlertedAt: z.string().nullable().default(null),
  /**
   * Transmission des commandes payées à CJ :
   * - off : désactivée (par défaut), les lignes passent en « à transmettre manuellement » ;
   * - sandbox : commande envoyée au bac à sable CJ (isSandbox=1), aucun achat, aucune expédition ;
   * - live_unpaid : commande réelle créée chez CJ SANS paiement (payType=3), à payer ensuite sur MyCJ.
   */
  orderMode: z.enum(["off", "sandbox", "live_unpaid"]).default("off"),
  /** Date d'activation : seules les commandes payées APRÈS cette date partent automatiquement (jamais les anciennes en masse). */
  orderModeSince: z.string().datetime().nullable().default(null),
  /** Pays d'expédition des produits CJ (entrepôt), code à 2 lettres. */
  fromCountryCode: z.string().length(2).default("CN"),
});
export type CjSettings = z.infer<typeof cjSchema>;

/**
 * Réglages AliExpress Dropshipping (deuxième fournisseur). Prix en euros demandés à l'API : aucun taux à saisir.
 * Les variantes expédiées hors des pays autorisés (par défaut : l'Union européenne) ne sont jamais importées.
 */
export const aliexpressSchema = z.object({
  /** Pays d'expédition acceptés (codes ISO). Par défaut, l'UE seulement : livraison rapide, sans douane. */
  allowedShipFrom: z.array(z.string().length(2)).default(["ES", "FR", "PL", "DE", "CZ", "IT", "BE", "NL", "PT", "AT", "HU", "SK", "SI"]),
  /** Délai de livraison maximal accepté (jours) pour le transporteur retenu. */
  maxDeliveryDays: z.number().int().min(2).max(40).default(12),
  /**
   * Transmission des commandes payées à AliExpress :
   * - off (par défaut) : lignes « à transmettre manuellement », rien n'est commandé ;
   * - live_unpaid : commande créée chez AliExpress SANS paiement (try_to_pay=false), à régler ensuite sur AliExpress.
   */
  orderMode: z.enum(["off", "live_unpaid"]).default("off"),
  /** Synchronisation horaire des coûts et stocks des produits importés. */
  syncEnabled: z.boolean().default(true),
});
export type AliExpressSettings = z.infer<typeof aliexpressSchema>;

/**
 * Enrichissement du catalogue depuis CJ : mots-clés de recherche (anglais, langue du catalogue CJ)
 * par sous-catégorie de la boutique (slug), et nombre de produits visé par sous-catégorie.
 * Modifiable depuis l'administration : aucune modification de code nécessaire pour enrichir le catalogue.
 */
export const catalogSchema = z.object({
  targetPerCategory: z.number().int().min(1).max(100).default(15),
  cjKeywords: z.record(z.string(), z.array(z.string().min(2).max(60)).max(20)).default({}),
  /** Prix d'achat CJ minimal et maximal (USD) des produits proposés : en dessous, le transport rend la vente déficitaire. */
  minCostUsd: z.number().min(0).max(1000).default(6),
  maxCostUsd: z.number().min(1).max(5000).default(40),
  /**
   * Enrichissement automatique planifié (tâche « cj-enrichissement ») : actif jusqu'à cette date ISO incluse,
   * puis s'arrête de lui-même. null = coupé. Les produits trouvés arrivent en BROUILLON, jamais publiés automatiquement.
   */
  autoDiscoveryUntil: z.string().datetime().nullable().default(null),
});
export type CatalogSettings = z.infer<typeof catalogSchema>;

/** Sécurité des comptes. */
export const securitySchema = z.object({
  /**
   * Exiger la double authentification pour tout compte de l'équipe (admin, support…).
   * Désactivé par défaut pour ne bloquer personne : l'administrateur l'active après avoir configuré sa propre 2FA.
   */
  adminRequire2fa: z.boolean().default(false),
});
export type SecuritySettings = z.infer<typeof securitySchema>;

/**
 * Newsletter commerciale. L'envoi reste coupé tant que l'exploitant ne l'a pas activé
 * (après validation de la connexion Resend) : aucune campagne ne part, même approuvée ou programmée.
 */
export const newsletterSchema = z.object({
  sendingEnabled: z.boolean().default(false),
  /** Nombre maximum de produits par campagne. */
  maxProducts: z.number().int().min(1).max(24).default(8),
  /**
   * Préparation automatique de campagnes périodiques. Elle crée seulement un BROUILLON (jamais approuvé,
   * jamais envoyé) : un administrateur relit, s'envoie un test, approuve puis programme.
   */
  autoDraft: z.object({
    enabled: z.boolean().default(false),
    frequency: z.enum(["hebdomadaire", "mensuelle"]).default("hebdomadaire"),
    /** Jour de préparation (1 = lundi … 7 = dimanche), heure de Paris. */
    weekday: z.number().int().min(1).max(7).default(2),
    hour: z.number().int().min(0).max(23).default(9),
    template: z.enum(["nouveautes", "promotions", "selection", "saison"]).default("nouveautes"),
  }).default({ enabled: false, frequency: "hebdomadaire", weekday: 2, hour: 9, template: "nouveautes" }),
});
export type NewsletterSettings = z.infer<typeof newsletterSchema>;

/**
 * Conservation des données (RGPD). La purge automatique est coupée par défaut : la tâche planifiée
 * se contente alors de compter ce qui serait supprimé. L'exploitant l'active après relecture des durées.
 */
export const privacySchema = z.object({
  purgeEnabled: z.boolean().default(false),
});
export type PrivacySettings = z.infer<typeof privacySchema>;

/**
 * Habillage saisonnier de Noël (bandeau festif, neige, décor 3D, page /noel, lien dans le menu Boutique).
 * Actif par défaut du 1er au 26 décembre ; désactivable à tout moment depuis Marketing → Noël.
 */
export const seasonalSchema = z.object({
  christmasEnabled: z.boolean().default(true),
  /** Début et fin (incluse) au format MM-JJ, heure de Paris. */
  christmasStart: z.string().regex(/^\d{2}-\d{2}$/).default("12-01"),
  christmasEnd: z.string().regex(/^\d{2}-\d{2}$/).default("12-26"),
  /** Flocons animés (désactivés automatiquement si l'appareil demande moins d'animations). */
  snow: z.boolean().default(true),
});
export type SeasonalSettings = z.infer<typeof seasonalSchema>;

const schemas = { seasonal: seasonalSchema, privacy: privacySchema, newsletter: newsletterSchema, security: securitySchema, business: businessSchema, tax: taxSchema, store: storeSchema, cj: cjSchema, aliexpress: aliexpressSchema, catalog: catalogSchema } as const;
type Key = keyof typeof schemas;
type Value<K extends Key> = z.infer<(typeof schemas)[K]>;

async function read<K extends Key>(key: K): Promise<Value<K>> {
  const row = await db.appSetting.findUnique({ where: { key } });
  return schemas[key].parse(row?.value ?? {}) as Value<K>;
}

export const getSetting = cache(read);

export async function setSetting<K extends Key>(key: K, value: z.input<(typeof schemas)[K]>, actorId?: string) {
  const parsed = schemas[key].parse(value);
  await db.appSetting.upsert({
    where: { key },
    create: { key, value: parsed, updatedById: actorId },
    update: { value: parsed, updatedById: actorId },
  });
  return parsed;
}

/** Points bloquants à traiter avant une ouverture commerciale. */
export async function launchChecklist() {
  const [b, t] = await Promise.all([read("business"), read("tax")]);
  const issues: string[] = [];
  if (t.vatMode === "UNCONFIGURED") issues.push("Régime de TVA non choisi (Réglages → Fiscalité).");
  if (t.vatMode === "STANDARD" && !b.vatNumber) issues.push("Numéro de TVA intracommunautaire manquant.");
  if (!b.mediatorName) issues.push("Médiateur de la consommation non renseigné (obligatoire en B2C).");
  if (!b.hostName) issues.push("Hébergeur du site non renseigné (mentions légales).");
  if (b.registeredAddress && b.contactAddress && b.registeredAddress !== b.contactAddress)
    issues.push("L'adresse de contact diffère du siège inscrit au RCS : mettre à jour le registre ou les mentions.");
  const activeRates = await db.shippingRate.count({ where: { isActive: true } });
  if (activeRates === 0) issues.push("Aucun tarif de livraison actif : le panier affiche « Non disponible » et aucune commande n'est possible (Ventes → Transporteurs et tarifs).");
  const draftLegal = await db.page.count({ where: { key: { in: ["terms", "returns", "shipping", "privacy", "cookies"] }, status: { not: "PUBLISHED" } } });
  if (draftLegal > 0) issues.push(`${draftLegal} page(s) obligatoire(s) non publiée(s) (CGV, retours, livraison, confidentialité, cookies) : Contenu → Pages.`);
  const legalPages = await db.page.count({ where: { needsLegalReview: true } });
  if (legalPages > 0) issues.push(`${legalPages} page(s) légale(s) à faire valider par un professionnel.`);
  return issues;
}
