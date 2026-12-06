import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { Webhook } from "svix";
import { db } from "@/lib/db";
import { resetDb } from "./helpers";

// Secret de test uniquement (format Svix : « whsec_ » + base64).
const SECRET = `whsec_${Buffer.from("resend-test-secret-not-real-000000").toString("base64")}`;

function signed(payload: string, opts: { secret?: string; id?: string; at?: Date } = {}) {
  const id = opts.id ?? `msg_${Math.random().toString(36).slice(2)}`;
  const at = opts.at ?? new Date();
  const signature = new Webhook(opts.secret ?? SECRET).sign(id, at, payload);
  return new Request("http://localhost/api/webhooks/resend", {
    method: "POST",
    body: payload,
    headers: { "svix-id": id, "svix-timestamp": String(Math.floor(at.getTime() / 1000)), "svix-signature": signature },
  });
}

async function makeSentEmail(resendId: string) {
  return db.emailLog.create({ data: { idempotencyKey: `test:${resendId}`, to: "client@example.test", subject: "Test", type: "order_confirmation", status: "SENT", resendId, attempts: 1, sentAt: new Date() } });
}

describe("route webhook Resend", () => {
  let POST: (req: Request) => Promise<Response>;
  beforeAll(async () => {
    process.env.RESEND_WEBHOOK_SECRET = SECRET;
    ({ POST } = await import("@/app/api/webhooks/resend/route"));
  });
  beforeEach(resetDb);

  it("rejette une requête sans signature", async () => {
    const res = await POST(new Request("http://localhost/api/webhooks/resend", { method: "POST", body: "{}" }));
    expect(res.status).toBe(400);
  });

  it("rejette une signature faite avec un autre secret", async () => {
    const other = `whsec_${Buffer.from("un-autre-secret-de-test-0000000000").toString("base64")}`;
    const res = await POST(signed(JSON.stringify({ type: "email.delivered", data: { email_id: "re_1" } }), { secret: other }));
    expect(res.status).toBe(400);
  });

  it("rejette un événement signé trop ancien (rejeu)", async () => {
    const res = await POST(signed(JSON.stringify({ type: "email.delivered", data: { email_id: "re_1" } }), { at: new Date(Date.now() - 60 * 60 * 1000) }));
    expect(res.status).toBe(400);
  });

  it("accepte un événement signé (régression : plus d'erreur 500) et enregistre « delivered »", async () => {
    const log = await makeSentEmail("re_delivered");
    const res = await POST(signed(JSON.stringify({ type: "email.delivered", created_at: new Date().toISOString(), data: { email_id: "re_delivered" } })));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true });
    expect((await db.emailLog.findUniqueOrThrow({ where: { id: log.id } })).status).toBe("DELIVERED");
  });

  it("enregistre « bounced » et « failed »", async () => {
    const a = await makeSentEmail("re_bounced");
    const b = await makeSentEmail("re_failed");
    expect((await POST(signed(JSON.stringify({ type: "email.bounced", data: { email_id: "re_bounced" } })))).status).toBe(200);
    expect((await POST(signed(JSON.stringify({ type: "email.failed", data: { email_id: "re_failed" } })))).status).toBe(200);
    expect((await db.emailLog.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("BOUNCED");
    expect((await db.emailLog.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("FAILED");
  });

  it("répond 200 sans rien changer pour un type non suivi ou un e-mail inconnu", async () => {
    const log = await makeSentEmail("re_known");
    expect((await POST(signed(JSON.stringify({ type: "email.opened", data: { email_id: "re_known" } })))).status).toBe(200);
    expect((await POST(signed(JSON.stringify({ type: "email.delivered", data: { email_id: "re_inconnu" } })))).status).toBe(200);
    expect((await db.emailLog.findUniqueOrThrow({ where: { id: log.id } })).status).toBe("SENT");
  });

  it("répond 400 (et non 500) à un corps signé mais illisible", async () => {
    expect((await POST(signed("pas du json"))).status).toBe(400);
  });
});
