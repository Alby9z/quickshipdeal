import type { BusinessSettings, StoreSettings, TaxSettings } from "./service";

/**
 * Projets de textes juridiques complets pour une boutique en ligne B2C en France (dropshipping, livraison France).
 * Ils sont pré-remplis avec les informations réelles saisies dans Réglages ; toute donnée manquante
 * reste signalée « [À COMPLÉTER …] » (la publication est bloquée tant qu'il en reste).
 * Ce ne sont pas des conseils juridiques : relecture par l'exploitant (ou un professionnel) obligatoire.
 */

type Ctx = { business: BusinessSettings; store: StoreSettings; tax: TaxSettings; shipping: { priceCents: number; freeFromCents: number | null } | null };

const todo = (what: string) => `[À COMPLÉTER : ${what}]`;
const v = (value: string, what: string) => (value?.trim() ? value.trim() : todo(what));
const euros = (c: number) => `${(c / 100).toFixed(2).replace(".", ",")} €`;

function seller(b: BusinessSettings) {
  return [
    `${v(b.tradeName, "nom commercial")} — ${v(b.legalName, "nom de l'exploitant / dénomination")}`,
    `${v(b.legalForm, "forme juridique")}, SIRET ${v(b.siret, "SIRET")}`,
    `Siège : ${v(b.registeredAddress, "adresse du siège")}`,
    `Adresse de correspondance : ${v(b.contactAddress, "adresse de contact")}`,
    `E-mail : ${v(b.email, "e-mail de contact")}${b.phone ? ` — Téléphone : ${b.phone}` : ""}`,
  ].join("  \n");
}

function vatSentence(t: TaxSettings, b: BusinessSettings) {
  if (t.vatMode === "FRANCHISE") return "TVA non applicable, article 293 B du Code général des impôts : les prix sont indiqués nets de taxe.";
  if (t.vatMode === "STANDARD") return `Les prix sont indiqués toutes taxes comprises (TVA française incluse). N° de TVA intracommunautaire : ${v(b.vatNumber, "numéro de TVA")}.`;
  return todo("régime de TVA : franchise en base (art. 293 B du CGI) ou TVA collectée — à choisir dans Réglages → Fiscalité");
}

function shippingSentence(c: Ctx) {
  if (!c.shipping) return todo("tarif de livraison actif (Administration → Transporteurs)");
  return `Livraison standard suivie en France métropolitaine : ${euros(c.shipping.priceCents)}${c.shipping.freeFromCents != null ? `, offerte dès ${euros(c.shipping.freeFromCents)} d'achats` : ""}.`;
}

const mediator = (b: BusinessSettings) =>
  b.mediatorName ? `${b.mediatorName}${b.mediatorUrl ? ` — ${b.mediatorUrl}` : ""}` : todo("nom, adresse et site du médiateur de la consommation auquel vous adhérez (obligatoire)");

const WITHDRAWAL_FORM = `### Formulaire type de rétractation
(Annexe à l'article R221-1 du Code de la consommation — à compléter et renvoyer uniquement si vous souhaitez vous rétracter du contrat. Vous pouvez aussi faire la demande depuis votre espace client.)

> À l'attention de [nom et adresse du vendeur ci-dessus, e-mail] :
> Je/nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la vente du bien (*) ci-dessous :
> Commandé le (*) / reçu le (*) :
> Numéro de commande :
> Nom du (des) consommateur(s) :
> Adresse du (des) consommateur(s) :
> Signature du (des) consommateur(s) (uniquement en cas de notification sur papier) :
> Date :
> (*) Rayez la mention inutile.`;

export const LEGAL_DRAFTS: Record<string, (c: Ctx) => string> = {
  terms: (c) => `## 1. Vendeur
${seller(c.business)}

## 2. Champ d'application
Les présentes conditions générales de vente (CGV) s'appliquent à toute commande passée sur le site QuickShipDeals par un consommateur (personne physique agissant à des fins non professionnelles). Elles sont acceptées lors de la validation de la commande ; la version applicable est celle en vigueur à la date de la commande (version ${c.store.termsVersion}).

## 3. Produits
Les caractéristiques essentielles de chaque produit (description, photos, variantes, dimensions, matières lorsque le fournisseur les communique) figurent sur sa fiche. Les produits sont expédiés par nos fournisseurs partenaires, depuis leurs entrepôts (principalement en Asie), directement à votre adresse. Les photographies sont aussi fidèles que possible mais n'ont pas de valeur contractuelle pour les nuances de couleur.

## 4. Prix
Les prix sont indiqués en euros. ${vatSentence(c.tax, c.business)} ${shippingSentence(c)} Le prix total, frais de livraison compris, est affiché avant la validation de la commande. Les éventuels droits et taxes à l'importation sont pris en charge par le vendeur : aucun frais supplémentaire n'est demandé à la livraison en France.

## 5. Commande
1. Ajout des produits au panier ;
2. Saisie ou choix de l'adresse de livraison et de facturation ;
3. Récapitulatif (produits, prix, frais de livraison, total) et acceptation des CGV ;
4. Paiement sécurisé.

Le contrat est conclu à la confirmation du paiement. Un e-mail de confirmation récapitule la commande ; la facture est disponible dans l'espace client. Nous pouvons refuser une commande anormale ou passée de mauvaise foi.

## 6. Paiement
Paiement par carte bancaire (et autres moyens proposés à l'écran) via Stripe, prestataire de paiement certifié PCI-DSS. QuickShipDeals n'a jamais accès à vos numéros de carte. Le débit intervient à la validation de la commande.

## 7. Livraison
Livraison en France métropolitaine uniquement. ${shippingSentence(c)} Le délai de livraison estimé est indiqué sur la fiche produit et dans le panier ; il court à compter de la confirmation du paiement. À défaut d'indication, la livraison intervient au plus tard 30 jours après la commande (article L216-1 du Code de la consommation). Un numéro de suivi est communiqué par e-mail dès l'expédition et consultable dans l'espace client. En cas de retard, vous pouvez nous mettre en demeure de livrer dans un délai raisonnable, puis résoudre le contrat et obtenir le remboursement (articles L216-2 et L216-3). Le risque de perte ou d'endommagement vous est transféré à la réception du colis (article L216-4). Voir la politique de livraison.

## 8. Droit de rétractation
Vous disposez de 14 jours à compter de la réception du produit (ou du dernier produit d'une commande livrée en plusieurs fois) pour vous rétracter, sans motif (articles L221-18 et suivants). Notifiez votre décision depuis votre espace client (« Un problème ? Retour, réclamation ou annulation »), par e-mail, ou au moyen du formulaire ci-dessous. Retournez ensuite le produit dans les 14 jours suivant votre notification, à l'adresse communiquée. ${todo("frais de retour : à la charge du client (à préciser, art. L221-23) ou pris en charge par la boutique")} Nous vous remboursons la totalité des sommes versées, frais de livraison standard inclus, au plus tard 14 jours après votre notification, sur le moyen de paiement utilisé ; ce remboursement peut être différé jusqu'à réception du produit ou de la preuve de son expédition (article L221-24). Votre responsabilité peut être engagée en cas de dépréciation du produit résultant de manipulations autres que celles nécessaires pour en établir la nature, les caractéristiques et le bon fonctionnement.

Exceptions (article L221-28) : notamment les biens confectionnés selon vos spécifications ou nettement personnalisés, et les biens descellés après la livraison qui ne peuvent être renvoyés pour des raisons d'hygiène ou de protection de la santé.

${WITHDRAWAL_FORM}

## 9. Garanties légales
Tous les produits bénéficient de la garantie légale de conformité (articles L217-3 à L217-20 du Code de la consommation) et de la garantie des vices cachés (articles 1641 à 1649 du Code civil).

- Le consommateur dispose d'un délai de deux ans à compter de la délivrance du bien pour obtenir la mise en œuvre de la garantie légale de conformité en cas d'apparition d'un défaut de conformité. Durant ce délai, il n'est tenu d'établir que l'existence du défaut de conformité et non la date d'apparition de celui-ci.
- La garantie légale de conformité emporte obligation de fournir toutes les mises à jour nécessaires au maintien de la conformité du bien.
- Le consommateur a droit à la mise en conformité du bien par réparation ou remplacement ou, à défaut, à la réduction du prix ou à la résolution du contrat. Il peut suspendre tout ou partie du paiement jusqu'à ce que le vendeur satisfasse à ses obligations.
- Toute réparation réalisée au titre de la garantie légale de conformité prolonge celle-ci de six mois. Si le consommateur demande la réparation et que le vendeur ne la met pas en œuvre, la garantie est renouvelée pour le bien de remplacement.
- Le vendeur peut refuser la mise en conformité si elle est impossible ou entraîne des coûts disproportionnés.
- Le consommateur peut également faire valoir la garantie contre les vices cachés de la chose vendue au sens des articles 1641 à 1649 du Code civil, pendant deux ans à compter de la découverte du défaut, et choisir entre la résolution de la vente et une réduction du prix (article 1644 du Code civil).

Le vendeur qui fait obstacle de mauvaise foi à la mise en œuvre de la garantie légale de conformité encourt une amende civile d'un montant maximal de 300 000 euros, qui peut être porté jusqu'à 10 % du chiffre d'affaires moyen annuel (article L241-5).

Produit endommagé, défectueux, non conforme ou erreur de produit : signalez-le depuis votre espace client avec des photos ; les frais de retour sont alors à notre charge.

## 10. Service client, réclamations et médiation
Service client : ${v(c.business.email, "e-mail du service client")}, ou formulaire de contact. En cas de litige non résolu après réclamation écrite, vous pouvez recourir gratuitement au médiateur de la consommation (articles L611-1 et suivants) : ${mediator(c.business)}.

## 11. Données personnelles
Voir la politique de confidentialité.

## 12. Droit applicable
Droit français. Les consommateurs résidant dans un autre État membre conservent la protection des dispositions impératives de leur pays.`,

  returns: (c) => `## Résumé
- **14 jours** après réception pour changer d'avis (droit de rétractation), sans motif.
- Produit **endommagé, défectueux, non conforme ou erreur de produit** : garantie légale de conformité de **2 ans**, frais de retour à notre charge.
- **Colis non reçu** ou **annulation avant expédition** : demande en un clic depuis votre espace client.
- Remboursement sur le moyen de paiement utilisé, au plus tard **14 jours** après votre demande de rétractation.

## Faire une demande
Depuis votre espace client : Mes commandes → la commande → « Un problème ? Retour, réclamation ou annulation ». Choisissez le type de demande, les articles concernés et décrivez le problème (photos bienvenues pour un produit abîmé). Vous suivez ensuite le statut et échangez avec notre équipe dans « Mes retours ». Sans compte client : ${v(c.business.email, "e-mail du service client")}, en indiquant votre numéro de commande.

## Droit de rétractation (changement d'avis)
Vous disposez de ${c.store.returnWindowDays} jours à compter de la réception pour vous rétracter (articles L221-18 et suivants du Code de la consommation). Une fois la demande acceptée, nous vous communiquons l'adresse de retour ; renvoyez le produit dans les 14 jours, complet et dans son état d'origine. ${todo("frais de retour en cas de rétractation : à la charge du client ou pris en charge")}

Exclusions : biens personnalisés et produits descellés ne pouvant être renvoyés pour des raisons d'hygiène (article L221-28).

## Adresse de retour
${c.business.returnAddress ? `Les retours sont à envoyer à l'adresse communiquée lors de l'acceptation de votre demande (${c.business.returnAddress}). Ne renvoyez aucun colis sans accord préalable : nos produits sont expédiés depuis des entrepôts partenaires.` : todo("adresse réelle de retour des colis (Réglages → Informations légales)")}

## Produit endommagé, défectueux ou non conforme
Signalez-le dès que possible avec photos. Selon le cas : remplacement, remboursement partiel ou total. Les frais de retour éventuels sont à notre charge. Vous bénéficiez de la garantie légale de conformité (2 ans) et de la garantie des vices cachés (voir les CGV, article 9).

## Colis non reçu, retard ou livraison refusée
Si le suivi n'évolue plus ou si la date estimée est dépassée, faites une demande « Colis non reçu » : nous ouvrons une enquête auprès du transporteur. Si le colis est perdu, nous le renvoyons ou le remboursons. Un colis refusé à la livraison ou retourné à l'expéditeur est remboursé à sa réception par nos partenaires (frais de livraison initiaux inclus en cas de rétractation).

## Annulation
Tant que la commande n'est pas expédiée, vous pouvez demander son annulation : elle est remboursée intégralement. Une fois expédiée, utilisez le droit de rétractation à réception.

## Remboursement
Sur le moyen de paiement utilisé lors de la commande, au plus tard 14 jours après la demande de rétractation (pouvant être différé jusqu'à réception du produit ou de la preuve d'expédition). Un e-mail confirme le remboursement ; le délai d'apparition sur le compte dépend de votre banque (généralement 5 à 10 jours ouvrés).`,

  shipping: (c) => `## Zone de livraison
France métropolitaine uniquement (hors Corse et DOM-TOM ${todo("confirmer l'inclusion ou non de la Corse")}).

## Tarifs
${shippingSentence(c)} Le montant exact est toujours affiché dans le panier avant paiement.

## Délais
Nos produits sont expédiés par nos fournisseurs partenaires depuis leurs entrepôts (principalement en Asie) directement chez vous. Le délai estimé est indiqué sur chaque fiche produit et dans le panier ; il comprend la préparation et l'acheminement. Sans indication, la livraison intervient au plus tard 30 jours après la commande (article L216-1 du Code de la consommation). Une commande de plusieurs produits peut arriver en plusieurs colis : chaque colis a son propre suivi.

## Suivi de colis
Dès l'expédition, vous recevez un e-mail avec le transporteur et le numéro de suivi. Le suivi est consultable à tout moment dans votre espace client (Mes commandes) ou sur la page « Suivi de commande » avec votre numéro de commande. Vous êtes informé par e-mail des étapes importantes (en transit, en cours de livraison, livré, incident).

## Retards, colis perdus ou endommagés
Si votre colis n'évolue plus ou n'arrive pas, faites une demande « Colis non reçu » depuis votre espace client : nous ouvrons une enquête et vous proposons un renvoi ou un remboursement si le colis est perdu. Colis abîmé : prenez des photos et signalez-le depuis votre espace client.

## Adresse de livraison
Vérifiez votre adresse avant de payer : un colis retourné à l'expéditeur pour adresse erronée ou incomplète ne peut être réexpédié qu'à nouveaux frais.

## Droits et taxes
Aucun droit de douane ni frais supplémentaire n'est demandé à la livraison en France : ils sont pris en charge par le vendeur.`,

  privacy: (c) => `## Responsable du traitement
${seller(c.business)}

## Données collectées, finalités et bases légales
| Finalité | Données | Base légale | Durée de conservation |
|---|---|---|---|
| Compte client | nom, e-mail, mot de passe (haché), téléphone facultatif, paramètres de sécurité (2FA) | contrat | jusqu'à la suppression du compte, ou 3 ans après la dernière activité |
| Commandes, livraison, service après-vente | identité, adresses, contenu des commandes, échanges avec le service client | contrat | durée de la relation + 5 ans (prescription civile) |
| Facturation et comptabilité | factures, montants | obligation légale | 10 ans (article L123-22 du Code de commerce) |
| Paiement | traité par Stripe ; nous ne conservons que la référence du paiement | contrat | 13 mois pour les contestations de paiement |
| Newsletter | e-mail | consentement (double confirmation) | jusqu'au désabonnement, ou 3 ans sans interaction |
| Sécurité, prévention de la fraude | adresse IP, journaux de connexion, journal des actions sensibles | intérêt légitime / obligation légale | 12 mois |
| Mesure d'audience | uniquement avec votre consentement | consentement | 13 mois maximum (cookies), 25 mois (données) |

## Destinataires et sous-traitants
- Stripe Payments Europe (paiement) ;
- Resend (envoi des e-mails transactionnels) ;
- Netlify, Inc. (hébergement du site) et Neon (base de données, région Union européenne — Francfort) ;
- CJdropshipping et ses transporteurs (préparation et livraison : nom, adresse, téléphone, contenu de la commande) ;
- ${todo("tout autre prestataire (comptabilité, outil de mesure d'audience…)")}.

Certains prestataires sont situés hors de l'Union européenne (États-Unis : Netlify, Resend, Stripe Inc. ; Chine/Hong Kong : CJdropshipping pour l'expédition). Ces transferts sont encadrés par le cadre de protection des données UE–États-Unis lorsque le prestataire y adhère et/ou par des clauses contractuelles types de la Commission européenne ; le transfert au fournisseur est nécessaire à l'exécution de votre commande (article 49.1.b du RGPD). ${todo("vérifier les garanties propres à chaque prestataire")}

## Sécurité
Connexion chiffrée (HTTPS), mots de passe hachés, double authentification disponible pour tous les comptes, limitation des tentatives de connexion, accès administrateur restreint et journalisé, aucune donnée de carte bancaire stockée sur nos serveurs.

## Vos droits
Accès, rectification, effacement, limitation, opposition, portabilité, directives post mortem, retrait du consentement à tout moment. Depuis votre espace client : export de vos données (fichier JSON) et suppression de votre compte. Ou par e-mail : ${v(c.business.email, "e-mail de contact")}. Réponse sous un mois. Vous pouvez introduire une réclamation auprès de la CNIL (www.cnil.fr).

## Cookies
Voir la politique de cookies.`,

  cookies: () => `## Qu'est-ce qu'un cookie ?
Un petit fichier déposé sur votre appareil lors de la visite d'un site, qui permet notamment de mémoriser votre session ou vos préférences.

## Cookies strictement nécessaires (sans consentement)
| Cookie | Finalité | Durée |
|---|---|---|
| Session de connexion (better-auth) | vous garder connecté de façon sécurisée | 30 jours maximum |
| Vérification en deux étapes | sécuriser la connexion avec code à 6 chiffres | 10 minutes (30 jours si « appareil de confiance ») |
| Panier | conserver votre panier | 60 jours |
| Choix de consentement | mémoriser vos choix cookies | 6 mois |

Le paiement est réalisé sur la page sécurisée de Stripe, qui dépose ses propres cookies nécessaires à la prévention de la fraude.

## Mesure d'audience et marketing
Aucun cookie de mesure d'audience ou publicitaire n'est déposé sans votre accord préalable. ${todo("lister ici les outils si vous en ajoutez (nom, finalité, durée ≤ 13 mois)")}

## Gérer vos choix
Vous pouvez accepter, refuser ou personnaliser à tout moment via le lien « Gérer les cookies » en bas de chaque page. Refuser est aussi simple qu'accepter et n'empêche pas d'utiliser le site. Vos choix sont conservés 6 mois, puis redemandés.`,
};
