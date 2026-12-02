-- ─────────────────────────────────────────────────────────────────────────────
-- QuickShipDeals — rôle d'audit en LECTURE SEULE (PostgreSQL / Neon)
--
-- À exécuter UNE fois dans l'éditeur SQL de Neon, connecté en neondb_owner, sur la base neondb.
-- Ne PAS créer ce rôle depuis l'onglet « Roles » de la console Neon : la console ajoute
-- automatiquement le rôle à neon_superuser (droits d'écriture sur toutes les tables).
--
-- Avant de lancer : remplacer MOT_DE_PASSE_A_GENERER par un mot de passe aléatoire
-- (32 caractères ou plus), à conserver dans un gestionnaire de mots de passe ou dans la
-- variable d'environnement PROD_READONLY_DATABASE_URL. Ne jamais le coller dans une conversation.
-- ─────────────────────────────────────────────────────────────────────────────
BEGIN;

CREATE ROLE qsd_audit_ro
  LOGIN PASSWORD 'MOT_DE_PASSE_A_GENERER'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT
  CONNECTION LIMIT 3;

-- Toute session démarre en lecture seule et limitée dans le temps. C'est un garde-fou de plus :
-- même si une session désactive ce réglage, le rôle n'a AUCUN droit d'écriture sur les tables.
ALTER ROLE qsd_audit_ro SET default_transaction_read_only = on;
ALTER ROLE qsd_audit_ro SET statement_timeout = '60s';
ALTER ROLE qsd_audit_ro SET idle_in_transaction_session_timeout = '60s';

-- Connexion à la base et lecture du schéma public, sans création possible.
REVOKE ALL ON DATABASE neondb FROM qsd_audit_ro;
GRANT CONNECT ON DATABASE neondb TO qsd_audit_ro;
GRANT USAGE ON SCHEMA public TO qsd_audit_ro;

-- Lecture de toutes les tables actuelles...
GRANT SELECT ON ALL TABLES IN SCHEMA public TO qsd_audit_ro;
-- ...et des tables créées plus tard par les migrations (exécutées en neondb_owner).
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON TABLES TO qsd_audit_ro;

-- Aucune lecture des secrets d'authentification ni des jetons d'intégration.
REVOKE SELECT ON TABLE public."account", public."session", public."verification",
                       public."twoFactor", public."IntegrationToken", public."rateLimit"
  FROM qsd_audit_ro;

COMMIT;

-- ─────────────────────────────────────────────────────────────────────────────
-- Vérifications (à lancer après le COMMIT) : chaque ligne doit afficher la valeur indiquée.
-- ─────────────────────────────────────────────────────────────────────────────
SELECT rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls   -- tout à false
FROM pg_roles WHERE rolname = 'qsd_audit_ro';

SELECT count(*) AS appartenances FROM pg_auth_members                       -- 0
WHERE member = 'qsd_audit_ro'::regrole;

SELECT count(*) FILTER (WHERE has_table_privilege('qsd_audit_ro', c.oid, 'SELECT')) AS lecture,              -- toutes les tables sauf les 6 tables secrètes
       count(*) FILTER (WHERE has_table_privilege('qsd_audit_ro', c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE')) AS ecriture -- 0
FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r';

SELECT has_schema_privilege('qsd_audit_ro', 'public', 'CREATE') AS creation_schema,   -- false
       has_database_privilege('qsd_audit_ro', 'neondb', 'CREATE') AS creation_base;   -- false

-- ─────────────────────────────────────────────────────────────────────────────
-- Retour arrière (supprime uniquement ce rôle et ses droits) :
--   ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public REVOKE SELECT ON TABLES FROM qsd_audit_ro;
--   DROP OWNED BY qsd_audit_ro;
--   DROP ROLE qsd_audit_ro;
-- ─────────────────────────────────────────────────────────────────────────────
