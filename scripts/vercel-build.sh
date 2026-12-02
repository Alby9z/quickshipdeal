#!/usr/bin/env bash
# Build Vercel : génère Prisma, synchronise les rôles gérés, applique les migrations, puis build Next.js.
# - Production : base de l'intégration Neon (DATABASE_EU_*), rôle propriétaire pour les migrations et le seed ;
#   l'application tourne ensuite avec le rôle limité qsd_app (DATABASE_APP_ROLE=qsd_app).
# - Preview isolée (PREVIEW_DB_ISOLATED=1) : migrations et seed sur la base neondb_preview, rôle qsd_preview.
# Les URL et mots de passe sont calculés par src/lib/db-url.ts / db-roles.ts et ne sont jamais affichés.
set -euo pipefail

npx prisma generate

# Rôles gérés (DB_ROLES_MANAGED=1) : création / mise à jour avec le rôle propriétaire, sans toucher aux données.
npx tsx scripts/sync-db-roles.ts

DB_ENV="$(npx tsx scripts/resolve-db-env.ts)"   # échoue (et arrête le build) si la preview viserait la production
eval "$DB_ENV"

if [ "${VERCEL_ENV:-}" = "production" ]; then
  if [ -z "${DATABASE_URL:-}" ] || [ -z "${DIRECT_URL:-}" ]; then
    echo "DATABASE_URL / DIRECT_URL manquants : base de données non configurée." >&2
    exit 1
  fi
  npx prisma migrate deploy
  npx tsx prisma/seed.ts
elif [ "${VERCEL_ENV:-}" = "preview" ] && [ "${DB_ISOLATED_PREVIEW:-0}" = "1" ]; then
  echo "Preview sur sa base dédiée (neondb_preview) : migrations et seed."
  npx prisma migrate deploy
  npx tsx prisma/seed.ts
fi

npx next build
