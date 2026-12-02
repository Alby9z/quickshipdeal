#!/usr/bin/env bash
# Build Vercel : génère Prisma, applique les migrations, puis build Next.js.
# - Production : base de l'intégration Neon (DATABASE_EU_*), rôle propriétaire, migrations + seed.
# - Preview avec PREVIEW_DATABASE_URL : base de preview DÉDIÉE (neondb_preview), migrations + seed sur
#   cette base uniquement. Les URL sont choisies par src/lib/db-url.ts et ne sont jamais affichées.
set -euo pipefail

npx prisma generate
DB_ENV="$(npx tsx scripts/resolve-db-env.ts)"   # échoue (et arrête le build) si la preview vise la production
eval "$DB_ENV"

if [ "${VERCEL_ENV:-}" = "production" ]; then
  if [ -z "${DATABASE_URL:-}" ] || [ -z "${DIRECT_URL:-}" ]; then
    echo "DATABASE_URL / DIRECT_URL manquants : base de données non configurée." >&2
    exit 1
  fi
  npx prisma migrate deploy
  npx tsx prisma/seed.ts
elif [ "${VERCEL_ENV:-}" = "preview" ] && [ "${DB_ISOLATED_PREVIEW:-0}" = "1" ]; then
  echo "Preview sur sa base dédiée : application des migrations et du seed."
  npx prisma migrate deploy
  npx tsx prisma/seed.ts
fi

npx next build
