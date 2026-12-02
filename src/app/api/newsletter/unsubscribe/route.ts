import { NextResponse } from "next/server";
import { unsubscribe } from "@/modules/newsletter/subscribers";

export const dynamic = "force-dynamic";

/** Désinscription en un clic depuis le client de messagerie (en-têtes List-Unsubscribe / List-Unsubscribe-Post, RFC 8058). */
export async function POST(req: Request) {
  const t = new URL(req.url).searchParams.get("t") ?? "";
  const ok = t ? await unsubscribe(t) : false;
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
