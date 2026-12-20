import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { assertPermission } from "@/modules/auth/session";
import { siteUrl } from "@/lib/env";
import { exchangeAliExpressCode } from "@/integrations/aliexpress/client";
import { audit } from "@/modules/audit/service";
import { AE_OAUTH_PATH, AE_STATE_COOKIE } from "@/integrations/aliexpress/oauth";

export const dynamic = "force-dynamic";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Retour d'OAuth AliExpress : vérifie l'état, échange le code contre un jeton chiffré en base, puis revient à la fiche. */
export async function GET(req: Request) {
  let user;
  try {
    user = await assertPermission("supplier:write");
  } catch {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }
  const url = new URL(req.url);
  const jar = await cookies();
  const [expected = "", supplierId = ""] = (jar.get(AE_STATE_COOKIE)?.value ?? "").split(".");
  const back = (flag: string) => {
    const res = NextResponse.redirect(`${siteUrl()}/admin/fournisseurs/${encodeURIComponent(supplierId)}?ae=${flag}`);
    res.cookies.delete({ name: AE_STATE_COOKIE, path: AE_OAUTH_PATH });
    return res;
  };
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  if (!expected || !same(state, expected)) return back("etat-invalide");
  if (!code) return back("refus");
  try {
    const r = await exchangeAliExpressCode(code);
    await audit({ actorId: user.id, action: "supplier.aliexpress_oauth", entityType: "Supplier", entityId: supplierId, changes: { ok: true, account: r.account } });
    return back("connecte");
  } catch (e) {
    await audit({ actorId: user.id, action: "supplier.aliexpress_oauth", entityType: "Supplier", entityId: supplierId, changes: { ok: false, error: (e as Error).message.slice(0, 300) } });
    return back("erreur");
  }
}
