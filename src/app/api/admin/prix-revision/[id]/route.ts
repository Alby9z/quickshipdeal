import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { assertPermission } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

const e = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
const q = (s: string) => `"${s.replace(/"/g, '""')}"`;

/** Export CSV (Excel FR) d'une proposition de révision des prix. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertPermission("price:write");
  } catch {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }
  const { id } = await params;
  const lines = await db.priceRevisionLine.findMany({ where: { revisionId: id }, orderBy: [{ name: "asc" }] });
  const head = ["Produit / variante", "Prix CJ HT (€)", "Livraison CJ (€)", "Frais paiement (€)", "Coût complet estimé (€)", "Prix actuel TTC (€)", "Prix proposé TTC (€)", "Variation (%)", "Marge nette actuelle (€)", "Marge nette proposée (€)", "Fiabilité", "Manques", "Sélectionné", "Appliqué le"];
  const rows = lines.map((l) => [
    q(l.name), e(l.costCents), e(l.freightCents), e(l.feeCents), e(l.fullCostCents), e(l.currentPriceCents), e(l.proposedPriceCents),
    l.proposedPriceCents != null && l.currentPriceCents > 0 ? (((l.proposedPriceCents - l.currentPriceCents) / l.currentPriceCents) * 100).toFixed(1).replace(".", ",") : "",
    e(l.currentMarginCents), e(l.netMarginCents), l.reliability, q(l.issues.join(" ; ")), l.selected ? "oui" : "non", l.appliedAt?.toISOString() ?? "",
  ].join(";"));
  return new NextResponse("﻿" + [head.join(";"), ...rows].join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="revision-prix-${id}.csv"`, "Cache-Control": "no-store" },
  });
}
