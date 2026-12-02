/**
 * Référence affichée au client. Les références fournisseur CJ (« CJ-CJJT1034546 ») sont des identifiants techniques
 * servant à l'import, à la synchronisation et à la transmission des commandes : aucune règle ne les impose au
 * consommateur (Code de la consommation L111-1 et L221-5 : caractéristiques essentielles, prix, délais ; GPSR art. 19 :
 * identification du produit par sa dénomination, sa photo et son type). Elles restent en base et dans l'administration,
 * mais ne sont plus montrées sur la boutique.
 */
export function isSupplierReference(sku: string | null | undefined): boolean {
  return !!sku && /^CJ[-_]/i.test(sku.trim());
}

/** Référence montrable au client, ou null si c'est une référence fournisseur technique. */
export function customerReference(sku: string | null | undefined): string | null {
  if (!sku || !sku.trim() || isSupplierReference(sku)) return null;
  return sku.trim();
}
