# Configuration des services

Toutes les clés vont dans les **variables d'environnement** (fichier `.env` en local, réglages du projet Vercel et de l'hébergeur du worker en production). Jamais dans la base, le code ou le dépôt. L'état de chaque intégration est visible dans **Admin → Paramètres → Intégrations**.

## Stripe (obligatoire pour vendre)

1. Créer le compte Stripe au nom de l'entreprise, activer les paiements (vérification d'identité).
2. Développeurs → Clés API : copier `STRIPE_SECRET_KEY` (sk_live_… en production, sk_test_… en préproduction) et `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
3. Développeurs → Webhooks → Ajouter un endpoint : `https://VOTRE-DOMAINE/api/webhooks/stripe`, événements :
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `payment_intent.payment_failed`, `charge.refunded`, `refund.created`, `refund.updated`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`.
   Copier le secret de signature dans `STRIPE_WEBHOOK_SECRET`.
4. Activer les moyens de paiement souhaités (carte, Apple Pay, Google Pay) dans le tableau de bord Stripe.
5. Test local : `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.

## Resend (e-mails)

1. Ajouter et vérifier votre domaine (enregistrements DNS SPF/DKIM fournis par Resend).
2. `RESEND_API_KEY`, `EMAIL_FROM="QuickShipDeals <commandes@votre-domaine.fr>"`, `EMAIL_REPLY_TO`.
3. Webhook Resend → `https://VOTRE-DOMAINE/api/webhooks/resend` (événements `email.delivered`, `email.bounced`, `email.failed`), secret dans `RESEND_WEBHOOK_SECRET`.

## Cloudflare R2 (images)

1. Créer un bucket, activer l'accès public (domaine personnalisé conseillé, ex. `images.votre-domaine.fr`).
2. Créer un jeton API R2 (lecture/écriture sur ce bucket).
3. `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`, `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`, `S3_PUBLIC_URL=https://images.votre-domaine.fr`.
4. Règle CORS du bucket : autoriser `PUT` depuis votre domaine.
5. Vérifier que le domaine des images est autorisé par la directive `img-src` de la CSP (`next.config.ts`).

## Redis

Redis géré (Upstash, Railway, Render…). `REDIS_URL=rediss://…`. Même valeur pour le site et le worker.

## Fournisseurs

- **Manuel** : toujours disponible. Les commandes payées apparaissent « à transmettre » ; vous passez la commande chez le fournisseur et saisissez sa référence.
- **Import CSV** : Admin → Fournisseurs → fiche → Import CSV (`sku;titre;prix_achat;stock;disponibilite`).
- **CJ Dropshipping** : `CJ_API_KEY` uniquement (format `CJ1234567@api@…`, dans CJ > My CJ > Authorization > API). `CJ_API_EMAIL` n'est plus utilisée par l'API v2.0. Vérifier la connexion dans Administration > Fournisseurs > CJdropshipping > « Tester la connexion ». Le jeton CJ (180 jours) est stocké côté serveur dans la table `IntegrationToken`.
  - **Synchronisation automatique** (prix d'achat et stocks des produits importés) : planification Vercel `cj-sync-produits` déclarée dans `vercel.json`, toutes les 6 h (heure de Paris), sans Redis ni secret. La fonction `src/app/api/schedules/cj-sync/route.ts` est privée (déclencheur `schedule/v1beta`). Suivi : Vercel > projet > **Schedules** (historique, « Run Schedule ») et Administration > Synchronisations. Lancement manuel : fiche fournisseur CJ > « Synchroniser maintenant ». Prérequis : fournisseur CJ activé et taux USD → EUR renseigné ; le prix de vente ne change que si la marge automatique est activée.
  - **Transmission des commandes à CJ** : **désactivée par défaut** (réglage `cj.orderMode`, modifiable sur la fiche fournisseur CJ avec la permission « Modifier les réglages »). Modes : `off` (les lignes passent en « à transmettre manuellement »), `sandbox` (commande envoyée au bac à sable CJ, `isSandbox=1` : aucun achat, aucune expédition, la ligne reste à transmettre), `live_unpaid` (commande réelle créée chez CJ **sans paiement**, `payType=3`, à régler ensuite sur MyCJ ; confirmation « OUI » demandée). Le paiement automatique par le solde CJ (`payType=2`) n'est jamais utilisé. Transporteur : le moins cher renvoyé par `freightCalculate` depuis le pays `cj.fromCountryCode` (CN par défaut). Les adresses de la boutique n'ayant pas de « province », la ville est transmise à la place : à vérifier en bac à sable.
- **BigBuy** : `BIGBUY_API_KEY`. ⚠️ Adaptateur encore à l'état de squelette (`src/integrations/suppliers/`) : il reste « non configuré ».

## Suivi de colis

`TRACK17_API_KEY` ou `AFTERSHIP_API_KEY` : même remarque, adaptateurs à finaliser dans `src/integrations/tracking/index.ts`. En attendant, le suivi est saisi depuis la fiche commande.

## API REST et monitoring

- `API_V1_TOKEN` : `openssl rand -hex 32`, voir [api.md](api.md).
- `SENTRY_DSN` : facultatif. `LOG_LEVEL` : `info` en production.
