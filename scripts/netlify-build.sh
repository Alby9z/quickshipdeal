#!/usr/bin/env bash
# Build Netlify : mêmes étapes et mêmes garde-fous que le build Vercel (scripts/vercel-build.sh), puis
# assemblage des tâches planifiées.
# Le code distingue production et preview avec VERCEL_ENV ; sur Netlify cette variable est à définir par
# contexte (production → production, autres contextes → preview). On refuse de construire si elle manque
# ou ne correspond pas : une preview ne doit jamais toucher la base de production.
set -euo pipefail

case "${CONTEXT:-}" in
  production) attendu=production ;;
  *) attendu=preview ;;
esac
# Un site de test peut garder son déploiement principal en mode preview : toléré. L'inverse est refusé.
if [ "${VERCEL_ENV:-}" != "$attendu" ] && [ "${VERCEL_ENV:-}" != "preview" ]; then
  echo "VERCEL_ENV doit valoir « $attendu » dans le contexte Netlify « ${CONTEXT:-inconnu} »." >&2
  exit 1
fi

bash scripts/vercel-build.sh
node scripts/build-netlify-jobs.mjs
