# Héberger QuickShipDeals sur Netlify

Le site fonctionne sur Vercel **ou** Netlify avec le même code. `vercel.json` ne sert qu'à Vercel, `netlify.toml` qu'à Netlify.

## Ce qui change

| Sujet | Vercel | Netlify |
| --- | --- | --- |
| Build | `scripts/vercel-build.sh` | `scripts/netlify-build.sh` (mêmes étapes et garde-fous) |
| Maintenance | toutes les 15 min | toutes les heures |
| Synchro CJ | toutes les heures | 03:07 et 04:07 UTC, 12 min 30 par passage |
| Enrichissement CJ | toutes les 3 h | 05:07 UTC, 6 min et 30 brouillons au plus (si activé) |
| Synchro AliExpress | toutes les heures | 21:07 UTC |

Le rythme est réduit pour économiser les crédits Netlify et le quota de calcul Neon. Il se règle dans `src/modules/schedules/netlify.ts`.

## Variables propres à Netlify

- `VERCEL_ENV` : `production` dans le contexte production, `preview` ailleurs. Le build refuse de démarrer si la valeur manque ou si une preview demande `production`. Un site de test peut garder `preview` partout.
- `JOBS_SECRET` : secret aléatoire d'au moins 32 caractères, partagé entre la fonction planifiée et la fonction d'arrière-plan.
- `SCHEDULED_JOBS_ENABLED` : `1` pour activer les tâches. À activer seulement quand l'ancien hébergeur est arrêté, sinon elles tournent en double.

Les autres variables sont celles de `.env.example` et de `src/lib/db-url.ts`.

## Points d'attention avant la bascule

- **Rôles de la base** : avec `DB_ROLES_MANAGED=1`, le build change le mot de passe de `qsd_app` à partir de `DB_ROLES_SECRET`. Si la valeur diffère de celle de Vercel, l'ancien site perd l'accès à la base jusqu'à son prochain déploiement.
- **`BETTER_AUTH_SECRET`** : une nouvelle valeur déconnecte tout le monde et rend illisibles les codes de double authentification déjà enregistrés (à réactiver).
- **Région** : sur l'offre gratuite, les fonctions tournent aux États-Unis (Ohio) alors que la base est à Francfort. Le choix de la région demande l'offre Pro.
- **Webhooks** Stripe et Resend : ils visent le nom de domaine, donc rien à changer si le domaine est conservé.
- **Base Neon** : elle est gérée par l'intégration Vercel. Ne pas désinstaller cette intégration : les bases seraient supprimées.
