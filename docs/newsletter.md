# Newsletter QuickShipDeals

Administration → Marketing → Newsletter → **Campagnes** (`/admin/newsletter/campagnes`).

## Parcours
1. Créer un brouillon à partir d'un des 4 modèles : *Nouveautés et arrivages*, *Promotions et offres spéciales*, *Sélection de produits*, *Saison et événements commerciaux* (`src/modules/newsletter/templates.ts`).
2. Personnaliser : contenu éditorial, bannière (visuel de marque `public/newsletter/*.jpg`, photo d'un produit, image https), produits « Nouveautés », « Sélection du moment » (univers + produits), offres actives (promotions, codes). La livraison (prix et seuil de gratuité) est lue dans les tarifs actifs.
3. Aperçu ordinateur (640 px) et mobile (375 px), version texte.
4. E-mail de test : adresse de l'administrateur connecté ou `NEWSLETTER_TEST_RECIPIENTS` (liste séparée par des virgules) / `EMAIL_TEST_ALLOWLIST`. Objet `[TEST]`, jamais aux abonnés, 10 par heure.
5. Approuver, programmer (tâche de maintenance toutes les 15 min) ou envoyer.

## Verrous (inchangés)
Envoi aux abonnés seulement si : interrupteur `newsletter.sendingEnabled` activé (saisie « ACTIVER »), `RESEND_API_KEY` + `EMAIL_FROM` présents, campagne approuvée. Uniquement aux abonnés **confirmés** (double opt-in) dont les préférences couvrent le thème. En preview, Resend n'écrit qu'aux adresses de `EMAIL_TEST_ALLOWLIST`.

## Contenu réel uniquement
Produits revérifiés au rendu et à l'envoi (publiés, disponibles, avec photo), prix barré = référence 30 jours, offres expirées retirées automatiquement, réseaux sociaux affichés seulement s'ils sont renseignés (Paramètres → Informations légales).

## Statistiques
Table `NewsletterDelivery` (un envoi par abonné, reprise sans doublon). Délivrés / ouverts / cliqués / rebonds / plaintes viennent du webhook Resend (`/api/webhooks/resend`) ; les désinscriptions depuis l'e-mail sont attribuées à la campagne (`?c=`). Ouvertures et clics exigent le suivi activé sur le domaine dans Resend.

## Rendu
`src/modules/newsletter/render.ts` : tableaux 600 px, styles en ligne, une règle `@media` (empilement mobile), commentaires MSO pour Outlook, boutons en cellules colorées, version texte. Bannières régénérables : `node scripts/newsletter-banners.mjs`.

## Mise à jour du 14/12 (finalisation)

- **Offres** : seules les offres cochées ET enregistrées sur la campagne apparaissent. L'écran affiche « Actuellement dans l'e-mail (enregistré) », la confirmation nomme les codes enregistrés, le bloc test rappelle les offres incluses. Le test et l'aperçu reprennent toujours la version enregistrée.
- **Livraison** : un code « livraison offerte » à seuil inférieur au tarif général est présenté comme une exception (« dès 25 € avec ce code, au lieu de 49 € sans code »). Mention des conditions des codes (un par commande, une fois par client, peut être refusé sur certains articles : le panier l'indique).
- **E-mail de test** : si l'adresse de test est abonnée confirmée, ses vrais liens de désinscription/préférences sont utilisés (sans identifiant de campagne, donc hors statistiques) ; sinon les liens d'exemple ouvrent une page explicative.
- **Inscription** : page `/newsletter/merci` après envoi du formulaire ; pas de nouvel e-mail de confirmation pendant 10 min pour une adresse en attente ; e-mail `newsletter_welcome` après confirmation (préférences + désinscription).
- **Envoi** : une campagne sans aucun abonné confirmé n'est plus marquée « envoyée » (refus explicite, reste approuvée).
- **Périodique** : réglage `newsletter.autoDraft` (désactivé par défaut) ; la maintenance (toutes les 15 min) prépare un brouillon hebdomadaire ou mensuel au jour/heure choisis (Paris), uniquement s'il existe des produits réels. Jamais d'approbation ni d'envoi automatique.
