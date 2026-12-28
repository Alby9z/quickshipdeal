# Fournisseurs dropshipping

QuickShipDeals a deux fournisseurs indépendants, gérés depuis **Administration → Fournisseurs** :

| | CJdropshipping | AliExpress Dropshipping |
|---|---|---|
| Code | `src/integrations/cj`, `src/modules/suppliers/cj*.ts` | `src/integrations/aliexpress`, `src/modules/suppliers/aliexpress*.ts` |
| Authentification | `CJ_API_KEY` → jeton chiffré (`IntegrationToken` « cjdropshipping ») | `ALIEXPRESS_APP_KEY` + `ALIEXPRESS_APP_SECRET` + OAuth du compte acheteur → jeton chiffré (« aliexpress ») |
| Prix d'achat | USD → EUR (taux BCE) | EUR demandés à l'API (TVA AliExpress incluse, comptée comme coût) |
| Origine | Chine (`cj.fromCountryCode`) | Entrepôts UE uniquement (`aliexpress.allowedShipFrom`) |
| Synchro planifiée | `cj-sync-produits` (:07) | `aliexpress-sync-produits` (:27) |
| Commandes | `cj.orderMode` off / sandbox / live_unpaid | `aliexpress.orderMode` off / live_unpaid (try_to_pay=false) |

## Un seul moteur de marge

`src/modules/pricing/supplier-margin.ts` est utilisé par les deux connecteurs :

1. prix conseillé = `priceFromMarginRule(coût €, règle du fournisseur, TVA)` (×2,5 HT aujourd'hui, arrondi x,90) ;
   un fournisseur sans règle hérite de celle de CJ (`effectiveMarginRule`) ;
2. import refusé si la variante la moins rentable rapporte moins de 1 € après transport fournisseur et frais Stripe
   (1,5 % + 0,25 €), livraison supposée offerte (`evaluateSupplierOffer`).

La synchronisation (cœur commun `supplier-sync-core.ts`) ne modifie jamais un prix de vente : elle recopie coûts et
stocks, historise et alerte.

## Mise en service d'AliExpress

1. Créer l'application « Dropshipping » sur https://openservice.aliexpress.com (compte développeur, validation de 2 à 5 jours ouvrés). Détail plus bas.
2. Déclarer l'adresse de retour affichée dans la fiche fournisseur (`…/api/admin/fournisseurs/aliexpress/retour`).
3. Ajouter `ALIEXPRESS_APP_KEY` et `ALIEXPRESS_APP_SECRET` dans Vercel, redéployer.
4. Fournisseurs → « Créer la fiche AliExpress », l'activer, « Connecter le compte AliExpress », « Tester la connexion ».
5. Importer les catégories, relier aux sous-catégories, puis rechercher et importer (brouillons « ae-a-traduire »).

### Compte développeur et application (à faire par le titulaire du compte)

- **Un seul compte** : l'Open Platform se connecte avec un compte AliExpress existant. Si l'adresse
  est déjà un compte acheteur ou AliExpress Business, il faut cliquer « Se connecter » (登录) sur la
  page d'inscription et ne pas recréer de compte. L'erreur « Oups… (01) » à l'inscription vient le
  plus souvent d'une adresse déjà enregistrée, de la case d'acceptation de l'accord non cochée ou
  d'une session expirée (recharger la page). Ne jamais créer de doublon.
- **Type de développeur** : entreprise (QuickShipDeals, SIREN/TVA FR55981011810), coordonnées réelles
  du titulaire. L'accord développeur est accepté par le titulaire lui-même.
- **Application** : App Console → Create → catégorie **Dropshipping** (pas « Affiliates », qui ne
  donne ni stock fournisseur ni création de commande).
- **Méthodes utilisées par le code** (à vérifier dans les autorisations de l'application) :
  `aliexpress.ds.product.get`, `aliexpress.ds.freight.query`, `aliexpress.ds.category.get`,
  `aliexpress.ds.text.search`, `aliexpress.ds.order.create` (commandes, désactivé par défaut),
  plus `/auth/token/create` et `/auth/token/refresh`.
- **Callback URL** de l'application : l'adresse de retour affichée dans la fiche fournisseur.
- **Clés** : une fois l'application approuvée, App Key et App Secret sont dans le détail de
  l'application. Les saisir uniquement dans Vercel (Production + Preview, type Sensitive), jamais
  dans le code, un ticket ou une conversation. Puis redéployer.
