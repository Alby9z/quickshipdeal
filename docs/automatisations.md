# Automatisations et intégrations (état au 13/12/2026)

Pas de Redis ni de worker en production : toutes les tâches de fond tournent sur **Vercel Schedules**
(`vercel.json`, fonctions privées en `fra1`, même région que Neon). Le code garde un repli BullMQ
(`worker/`, `src/jobs/queues.ts`) qui ne s'active que si `REDIS_URL` est défini.

| Tâche | Fréquence | Où | Protection contre la double exécution | Reprise sur erreur |
|---|---|---|---|---|
| Synchro CJ (prix, stocks, taux BCE), recontrôle des marges | toutes les heures (:07) | `api/schedules/cj-sync` | synchro `RUNNING` < 10 min ignorée, intervalle mini 50 min par produit | produit suivant au prochain passage, journal `SupplierSync` |
| Rapprochement des paiements Stripe en attente, libération du stock | 15 min | `api/schedules/maintenance` | bail `lease:maintenance` (AppSetting, 6 min) + statuts idempotents | prochain passage |
| Nouvelles tentatives d'e-mails (`FAILED`, `QUEUED` bloqués < 48 h) | 15 min | maintenance | clé d'idempotence unique par e-mail (`EmailLog.idempotencyKey`) | 5 tentatives max, délai 15 → 120 min |
| Suivi colis CJ / transporteurs, alertes (non transmise 24 h, non expédiée 7 j, remboursements, e-mails en échec) | 15 min | maintenance | une notification par type et par lien et par 24 h | prochain passage |
| Relance des paniers abandonnés | 15 min | maintenance | clé d'idempotence par panier | — |
| Articles de blog programmés | 15 min | maintenance | changement de statut unique | — |
| Purge RGPD (conservation) | 15 min | maintenance | simple comptage tant qu'elle n'est pas activée dans Réglages | — |
| Transmission des commandes à CJ | au paiement (webhook) | `payments/webhook.ts` | verrou en base par ligne (`CJ_TRANSMISSION_EN_COURS`) ; jamais de nouvel essai automatique après un délai réseau (risque de double commande) | alerte admin « à transmettre manuellement » ; `cj.orderMode = off` aujourd'hui |

Les webhooks Stripe et Resend sont dédoublonnés par `ProcessedWebhookEvent` (identifiant d'événement).

## Intégrations

- **Stripe** : clé secrète + secret de webhook. Le panneau admin affiche le mode (réel / test) d'après le
  préfixe de la clé, sans jamais l'afficher. Les paiements `livemode=false` créent des commandes « test »,
  exclues des statistiques et jamais transmises à CJ.
- **Resend** : `RESEND_API_KEY` (envoi seul, domaine `mail.quickshipdeals.com`), `EMAIL_FROM`, `EMAIL_REPLY_TO`.
  Les statuts livré / rebond / plainte arrivent par le webhook `/api/webhooks/resend` (`RESEND_WEBHOOK_SECRET`).
- **Stockage R2/S3** : facultatif. Les images produits sont hébergées par le fournisseur ; R2 ne sert qu'au
  téléversement d'images personnelles depuis l'admin. Non configuré.
- **Redis** : facultatif (voir plus haut). Non configuré.
