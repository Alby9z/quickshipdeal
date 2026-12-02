import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { assertPermission } from "@/modules/auth/session";
import { lineToMaster } from "@/modules/pricing/revision-service";
import { masterCsv, masterSummary, summaryCsv } from "@/modules/pricing/master-export";

export const dynamic = "force-dynamic";

/**
 * Tableau tarifaire maître d'une version de proposition (CSV Excel FR, séparateur « ; »).
 * `?vue=resume` : statistiques globales de la même version.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertPermission("price:write");
  } catch {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }
  const { id } = await params;
  const revision = await db.priceRevision.findUnique({ where: { id } });
  if (!revision) return NextResponse.json({ error: "Version introuvable" }, { status: 404 });
  // Ordre stable : produit (nom puis identifiant), ligne produit avant ses variantes.
  const lines = await db.priceRevisionLine.findMany({ where: { revisionId: id }, orderBy: [{ name: "asc" }, { productId: "asc" }, { variantId: { sort: "asc", nulls: "first" } }] });
  const rows = lines.map(lineToMaster);
  const p = { vatBps: revision.vatBps, altVatBps: revision.altVatBps, extraCents: revision.extraCents, markupBps: revision.markupBps };
  const stamp = revision.createdAt.toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const resume = new URL(req.url).searchParams.get("vue") === "resume";
  const inv = revision.inventory as { total?: number; deleted?: number; archived?: number; visibleInShop?: number } | null;
  const body = resume
    ? summaryCsv(masterSummary(rows, p), p, [["Version", revision.id], ["Générée le", revision.createdAt.toISOString()], ...(inv ? ([["Produits en base (supprimés compris)", inv.total ?? ""], ["Visibles en boutique", inv.visibleInShop ?? ""], ["Archivés", inv.archived ?? ""], ["Supprimés", inv.deleted ?? ""]] as [string, string | number][]) : [])])
    : masterCsv(rows, p);
  return new NextResponse(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tableau-prix-${resume ? "resume-" : ""}${stamp}-${id}.csv"`, "Cache-Control": "no-store" },
  });
}
