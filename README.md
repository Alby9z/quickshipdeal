# QuickShipDeals

**Plateforme e-commerce française — Commerce digital, solutions commerciales et automatisation.**

[Site officiel](https://www.quickshipdeals.com) · [DigiProgTech](https://digiprogtech.com)

QuickShipDeals est une plateforme e-commerce développée pour centraliser les activités commerciales, la gestion des clients, les paiements et les opérations de vente en ligne.

Le projet s'inscrit dans un partenariat technique avec **DigiProgTech**, spécialisé dans le développement web, l'ingénierie logicielle, le SEO et les solutions numériques.

## Présentation du projet

QuickShipDeals a pour objectif de proposer une infrastructure e-commerce complète, évolutive et sécurisée.

Les fonctionnalités du projet comprennent notamment :

- Boutique en ligne et catalogue de produits.
- Gestion des comptes clients.
- Paiements sécurisés avec Stripe.
- Back-office d'administration.
- Gestion des commandes et des opérations commerciales.
- Automatisation des tâches en arrière-plan.
- Gestion des notifications et communications clients.
- Intégrations avec des services externes.

Les fonctionnalités effectivement disponibles dépendent de leur état d'implémentation et de configuration.

## Architecture technique

- Next.js 15 — App Router
- React 19
- TypeScript strict
- Tailwind CSS 4
- Framer Motion
- Prisma 6
- PostgreSQL
- Better Auth
- Stripe Checkout et webhooks signés
- Resend
- Cloudflare R2 (API S3)
- Redis et BullMQ
- Vitest
- Playwright
- GitHub Actions

## Démarrage rapide

```bash
cp .env.example .env
docker compose up -d
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Pour lancer le worker dans un second terminal :

```bash
npm run worker
```

Consulter la documentation d'installation avant toute mise en production.

## Documentation

- Architecture : `docs/architecture.md`
- Installation : `docs/installation.md`
- Configuration : `docs/configuration.md`
- Déploiement : `docs/deploiement.md`
- Administration : `docs/guide-admin.md`
- API REST : `docs/api.md`
- Préparation à l'ouverture : `docs/avant-ouverture.md`

## Partenariat technique

**DigiProgTech** accompagne QuickShipDeals sur les dimensions techniques et numériques :

- Développement web et ingénierie logicielle.
- Architecture et évolution des applications.
- SEO et optimisation technique.
- Automatisation et intégrations numériques.

Site : https://digiprogtech.com

## Fiabilité et transparence

Aucune donnée commerciale fictive n'est utilisée.

- Aucun faux produit, prix, avis ou commande.
- Aucune simulation de paiement réel.
- Les intégrations non configurées restent désactivées.
- Les informations légales et commerciales doivent être vérifiées avant publication.

## Projet

**QuickShipDeals — Une plateforme e-commerce pensée pour évoluer.**

Site officiel : https://www.quickshipdeals.com

Partenaire technique : [DigiProgTech](https://digiprogtech.com)
