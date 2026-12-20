-- Deuxième fournisseur dropshipping : AliExpress (API Dropshipping officielle).
-- Ajout d'une valeur d'énumération uniquement : aucune donnée existante n'est modifiée.
ALTER TYPE "SupplierType" ADD VALUE IF NOT EXISTS 'ALIEXPRESS';
