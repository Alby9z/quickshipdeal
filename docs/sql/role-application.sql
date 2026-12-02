-- ─────────────────────────────────────────────────────────────────────────────
-- QuickShipDeals — rôle d'EXÉCUTION de l'application (PostgreSQL / Neon)
--
-- But : le site tourne avec ce rôle limité (lire / écrire des lignes), tandis que les
-- migrations du build gardent le rôle propriétaire neondb_owner. Une faille dans l'application
-- ne pourrait alors ni supprimer une table, ni modifier le schéma, ni créer de rôle.
--
-- À exécuter UNE fois dans l'éditeur SQL de Neon, connecté en neondb_owner, sur la base neondb
-- (et sur chaque branche qui doit l'utiliser). Ne PAS créer ce rôle depuis l'onglet « Roles »
-- de la console Neon : la console l'ajoute automatiquement à neon_superuser.
--
-- Avant de lancer : remplacer MOT_DE_PASSE_A_GENERER par un mot de passe aléatoire (32 caractères
-- ou plus). Ne jamais le coller dans une conversation. Ensuite, dans Vercel, créer la variable
-- DATABASE_APP_URL (URL « pooled » de Neon avec l'utilisateur qsd_app) : src/lib/db.ts l'utilise
-- automatiquement à l'exécution. Retirer la variable suffit pour revenir au rôle propriétaire.
-- ─────────────────────────────────────────────────────────────────────────────
BEGIN;

CREATE ROLE qsd_app
  LOGIN PASSWORD 'MOT_DE_PASSE_A_GENERER'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT;

ALTER ROLE qsd_app SET statement_timeout = '120s';
ALTER ROLE qsd_app SET idle_in_transaction_session_timeout = '120s';

REVOKE ALL ON DATABASE neondb FROM qsd_app;
GRANT CONNECT ON DATABASE neondb TO qsd_app;
GRANT USAGE ON SCHEMA public TO qsd_app;          -- utilisation seulement, pas CREATE

-- Lecture et écriture de lignes sur toutes les tables actuelles (pas TRUNCATE, ni REFERENCES, ni TRIGGER).
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO qsd_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO qsd_app;
-- ... et sur celles que les migrations (exécutées en neondb_owner) créeront plus tard.
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO qsd_app;
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO qsd_app;

-- L'historique des migrations n'appartient qu'au rôle propriétaire.
REVOKE ALL ON TABLE public."_prisma_migrations" FROM qsd_app;

COMMIT;

-- ─────────────────────────────────────────────────────────────────────────────
-- Vérifications (après le COMMIT) : chaque ligne doit afficher la valeur indiquée.
-- ─────────────────────────────────────────────────────────────────────────────
SELECT rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls   -- tout à false
FROM pg_roles WHERE rolname = 'qsd_app';

SELECT count(*) AS appartenances FROM pg_auth_members WHERE member = 'qsd_app'::regrole;   -- 0

SELECT count(*) FILTER (WHERE NOT has_table_privilege('qsd_app', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) AS tables_sans_droit,  -- 1 (_prisma_migrations)
       count(*) FILTER (WHERE has_table_privilege('qsd_app', c.oid, 'TRUNCATE,REFERENCES,TRIGGER')) AS droits_en_trop          -- 0
FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r';

SELECT has_schema_privilege('qsd_app', 'public', 'CREATE') AS creation_schema,   -- false
       has_database_privilege('qsd_app', 'neondb', 'CREATE') AS creation_base;   -- false

-- ─────────────────────────────────────────────────────────────────────────────
-- Retour arrière : retirer d'abord DATABASE_APP_URL dans Vercel et redéployer, puis :
--   ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public REVOKE ALL ON TABLES FROM qsd_app;
--   ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public REVOKE ALL ON SEQUENCES FROM qsd_app;
--   DROP OWNED BY qsd_app;
--   DROP ROLE qsd_app;
-- ─────────────────────────────────────────────────────────────────────────────
