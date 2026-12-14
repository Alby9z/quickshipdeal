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
