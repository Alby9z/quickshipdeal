import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "./env";
import { rateLimit, clientIp } from "./rate-limit";

/**
 * Jeton dédié au flux marketing (MARKETING_FEED_TOKEN, 32 caractères minimum), distinct d'API_V1_TOKEN :
 * il ne donne accès qu'au catalogue public, jamais aux commandes ni aux clients.
 */
export async function guardMarketing(req: Request): Promise<NextResponse | null> {
  const token = env().MARKETING_FEED_TOKEN;
  if (!token || token.length < 32) return NextResponse.json({ error: "Flux marketing non configuré" }, { status: 503 });
  if (!(await rateLimit(`marketing:${clientIp(req.headers)}`, 60, 60)).ok) return NextResponse.json({ error: "Trop de requêtes" }, { status: 429 });
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  return null;
}
