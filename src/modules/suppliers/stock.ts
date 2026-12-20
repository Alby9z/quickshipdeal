import type { AvailabilityStatus } from "@prisma/client";

/** Disponibilité boutique à partir d'un stock fournisseur (commun à tous les fournisseurs). */
export function availabilityFromStock(qty: number | null): AvailabilityStatus {
  if (qty == null) return "ON_ORDER";
  if (qty <= 0) return "OUT_OF_STOCK";
  if (qty <= 5) return "LOW_STOCK";
  return "IN_STOCK";
}
