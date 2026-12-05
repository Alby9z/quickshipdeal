import { NextResponse } from "next/server";
import { guardMarketing } from "@/lib/marketing-auth";
import { marketingCatalogue } from "@/modules/marketing/catalogue";
import { clampInt } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * GET /api/marketing/v1/catalogue?page=1&perPage=100&updatedSince=ISO
 * Produits publiés uniquement, lecture seule, pour l'AI Marketing Manager. Prix en centimes TTC, identiques à la boutique.
 * Auth : Authorization: Bearer <MARKETING_FEED_TOKEN>. Aucune donnée client, commande ou fournisseur.
 */
export async function GET(req: Request) {
  const denied = await guardMarketing(req);
  if (denied) return denied;
  const u = new URL(req.url);
  const raw = u.searchParams.get("updatedSince");
  const updatedSince = raw ? new Date(raw) : undefined;
  if (updatedSince && Number.isNaN(updatedSince.getTime())) return NextResponse.json({ error: "updatedSince invalide (date ISO attendue)" }, { status: 400 });
  const r = await marketingCatalogue({ page: clampInt(u.searchParams.get("page"), 1, 1000, 1), perPage: clampInt(u.searchParams.get("perPage"), 1, 100, 100), updatedSince });
  return NextResponse.json(
    { data: r.items, meta: { page: r.page, perPage: r.perPage, total: r.total, pages: r.pages, generatedAt: new Date().toISOString() } },
    { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
  );
}
