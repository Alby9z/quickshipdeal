/**
 * Motifs de contact du service client. Source unique pour le formulaire public, la validation serveur
 * et l'affichage admin. La colonne SupportTicket.category est un texte libre : ajouter un motif ne
 * demande aucune migration. Les 4 motifs historiques (question, complaint, gdpr, other) sont conservés
 * pour les tickets existants.
 */
export const CONTACT_CATEGORIES = [
  { value: "order", label: "Ma commande (suivi, livraison)", group: "Commande", needsOrder: true, hint: "Indiquez votre numéro de commande : nous retrouvons votre colis plus vite. Vous pouvez aussi consulter la page Suivi de commande." },
  { value: "damaged", label: "Colis abîmé, incomplet ou erreur d'article", group: "Commande", needsOrder: true, hint: "Joignez votre numéro de commande et décrivez le problème. Gardez le colis et l'emballage : nous pourrons vous demander des photos." },
  { value: "return", label: "Retour, rétractation ou remboursement", group: "Commande", needsOrder: true, hint: "Avec un compte, la demande se fait aussi depuis Mes commandes, bouton « Demander un retour »." },
  { value: "complaint", label: "Réclamation", group: "Commande", needsOrder: true, hint: "Expliquez la situation et ce que vous attendez : nous traitons chaque réclamation avec attention." },
  { value: "product", label: "Question sur un produit", group: "Avant achat", needsOrder: false, hint: "Précisez le nom du produit (ou collez le lien de sa page) et votre question : taille, compatibilité, utilisation…" },
  { value: "payment", label: "Paiement ou facture", group: "Avant achat", needsOrder: false, hint: "Pour une facture, indiquez le numéro de commande. Ne nous envoyez jamais vos numéros de carte bancaire." },
  { value: "question", label: "Autre question sur la boutique", group: "Avant achat", needsOrder: false, hint: "" },
  { value: "account", label: "Mon compte client", group: "Compte et données", needsOrder: false, hint: "Utilisez l'adresse e-mail de votre compte pour que nous puissions vous identifier." },
  { value: "gdpr", label: "Données personnelles (RGPD)", group: "Compte et données", needsOrder: false, hint: "Accès, rectification, effacement, opposition : écrivez depuis l'adresse e-mail concernée. Nous pourrons vous demander de confirmer votre identité." },
  { value: "partnership", label: "Partenariat, presse ou fournisseur", group: "Professionnels", needsOrder: false, hint: "Présentez votre société et votre proposition en quelques lignes." },
  { value: "other", label: "Autre demande", group: "Professionnels", needsOrder: false, hint: "" },
] as const;

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number]["value"];

export const CONTACT_CATEGORY_VALUES = CONTACT_CATEGORIES.map((c) => c.value) as [ContactCategory, ...ContactCategory[]];

/** Libellés courts pour l'administration. */
export const CONTACT_CATEGORY_LABELS: Record<string, string> = {
  order: "Commande / suivi",
  damaged: "Colis abîmé / erreur",
  return: "Retour / remboursement",
  complaint: "Réclamation",
  product: "Produit",
  payment: "Paiement / facture",
  question: "Question",
  account: "Compte client",
  gdpr: "Données personnelles",
  partnership: "Partenariat / presse",
  other: "Autre",
};

/** Motif présélectionné depuis l'URL (/contact?motif=return). Valeur inconnue : motif par défaut. */
export function parseContactCategory(raw: string | undefined | null): ContactCategory {
  return (CONTACT_CATEGORY_VALUES as readonly string[]).includes(raw ?? "") ? (raw as ContactCategory) : "order";
}
