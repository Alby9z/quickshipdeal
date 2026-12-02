import { NextResponse } from "next/server";
import { assertPermission } from "@/modules/auth/session";
import { inventoryRows } from "@/modules/pricing/revision-service";

export const dynamic = "force-dynamic";

const q = (s: string) => `"${s.replace(/"/g, '""')}"`;

/** Inventaire exhaustif du catalogue : un produit par ligne, supprimés compris, identifiant interne en tête. */
export async function GET() {
  try {
    await assertPermission("price:write");
  } catch {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }
  const rows = await inventoryRows();
  const head = ["Identifiant produit", "SKU", "Nom", "Statut", "Catégorie", "Disponibilité", "Origine", "Référence CJ (pid)", "Liens CJ (variantes)", "Variantes actives", "Photos", "Coût (€)", "Prix (€)", "Dernière synchro CJ"];
  const e = (c: number) => (c / 100).toFixed(2).replace(".", ",");
  const lines = rows.map((r) => [r.id, q(r.sku), q(r.name), r.status, q(r.category), r.availability, r.origin, q(r.cjPid), r.links, r.variants, r.images, e(r.costCents), e(r.priceCents), r.lastSync?.toISOString() ?? ""].join(";"));
  return new NextResponse("﻿" + [head.join(";"), ...lines].join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="inventaire-catalogue-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
}
