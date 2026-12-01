-- Ajout non destructif : produits mis en avant (« Notre sélection »). Aucun produit existant n'est modifié (false par défaut).
ALTER TABLE "Product" ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Product_isFeatured_idx" ON "Product"("isFeatured");
