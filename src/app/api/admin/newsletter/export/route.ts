import { NextResponse } from "next/server";
import { assertPermission } from "@/modules/auth/session";
import { confirmedSubscribersCsv } from "@/modules/newsletter/subscribers";
import { audit } from "@/modules/audit/service";

export const dynamic = "force-dynamic";

/** Export des abonnés ayant confirmé leur inscription (seuls autorisés à recevoir la newsletter). */
export async function GET() {
  let actor;
  try {
    actor = await assertPermission("customer:write");
  } catch {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }
  const { csv, count } = await confirmedSubscribersCsv();
  await audit({ actorId: actor.id, action: "newsletter.export", entityType: "NewsletterSubscriber", entityId: "confirmed", changes: { count } });
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="abonnes-newsletter-confirmes.csv"`, "Cache-Control": "no-store" } });
}
