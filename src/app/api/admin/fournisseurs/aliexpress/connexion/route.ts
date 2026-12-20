import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { assertPermission } from "@/modules/auth/session";
import { siteUrl } from "@/lib/env";
import { aliexpressAuthorizeUrl, aliexpressConfigured } from "@/integrations/aliexpress/client";
import { AE_OAUTH_PATH, AE_STATE_COOKIE, aeRedirectUri } from "@/integrations/aliexpress/oauth";

export const dynamic = "force-dynamic";


/**
 * Démarre l'autorisation OAuth du compte AliExpress de QuickShipDeals (réservé aux administrateurs « supplier:write »).
 * Un état aléatoire est posé dans un cookie httpOnly et vérifié au retour (protection CSRF).
 */
export async function GET(req: Request) {
  try {
    await assertPermission("supplier:write");
  } catch {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }
  const supplierId = new URL(req.url).searchParams.get("supplierId") ?? "";
  if (!aliexpressConfigured()) return NextResponse.redirect(`${siteUrl()}/admin/fournisseurs/${encodeURIComponent(supplierId)}?ae=cles-absentes`);
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(aliexpressAuthorizeUrl(aeRedirectUri(), state));
  res.cookies.set(AE_STATE_COOKIE, `${state}.${supplierId}`, { httpOnly: true, secure: true, sameSite: "lax", path: AE_OAUTH_PATH, maxAge: 600 });
  return res;
}
