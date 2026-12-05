import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { Webhook } from "svix";
import { db } from "@/lib/db";
import { resetDb } from "./helpers";

// Secret de test uniquement (format Svix : « whsec_ » + base64).
const SECRET = `whsec_${Buffer.from("resend-test-secret-not-real-111111").toString("base64")}`;

function signed(evt: unknown, id = `msg_${Math.random().toString(36).slice(2)}`) {
  const payload = JSON.stringify(evt);
  const at = new Date();
  return new Request("http://localhost/api/webhooks/resend", {
    method: "POST",
    body: payload,
    headers: { "svix-id": id, "svix-timestamp": String(Math.floor(at.getTime() / 1000)), "svix-signature": new Webhook(SECRET).sign(id, at, payload) },
  });
}

async function emailLog(resendId: string, status: "SENT" | "DELIVERED" | "BOUNCED" = "SENT") {
  return db.emailLog.create({ data: { idempotencyKey: `test:${resendId}`, to: "client@example.test", subject: "Test", type: "order_confirmation", status, resendId, attempts: 1, sentAt: new Date() } });
}
async function subscriber(email: string) {
  return db.newsletterSubscriber.create({ data: { email, status: "confirmed", unsubscribeToken: `tok-${email}`, consentAt: new Date() } });
}
async function customer(email: string) {
  return db.user.create({ data: { email, name: "Client", emailVerified: true, profile: { create: { marketingOptIn: true, marketingOptInAt: new Date() } } }, include: { profile: true } });
}
const statusOf = async (id: string) => (await db.emailLog.findUniqueOrThrow({ where: { id } })).status;

describe("webhook Resend : statuts ordonnés, idempotence, plaintes et rebonds", () => {
  let POST: (req: Request) => Promise<Response>;
  beforeAll(async () => {
    process.env.RESEND_WEBHOOK_SECRET = SECRET;
    ({ POST } = await import("@/app/api/webhooks/resend/route"));
  });
  beforeEach(resetDb);

  it("un même événement (même svix-id) n'est traité qu'une fois", async () => {
    const log = await emailLog("re_dup");
    const evt = { type: "email.delivered", data: { email_id: "re_dup" } };
    const first = await POST(signed(evt, "msg_dup"));
    expect(await first.json()).toEqual({ received: true });
    const again = await POST(signed(evt, "msg_dup"));
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ received: true, duplicate: true });
    expect(await statusOf(log.id)).toBe("DELIVERED");
    expect(await db.processedWebhookEvent.count({ where: { provider: "resend" } })).toBe(1);
  });

  it("un « delivered » arrivé après un « bounced » ne fait pas reculer le statut", async () => {
    const log = await emailLog("re_order");
    await POST(signed({ type: "email.bounced", data: { email_id: "re_order", bounce: { type: "Transient" } } }));
    await POST(signed({ type: "email.delivered", data: { email_id: "re_order" } }));
    expect(await statusOf(log.id)).toBe("BOUNCED");
  });

  it("un rebond après « delivered » est bien enregistré ; « failed » ne remplace pas « delivered »", async () => {
    const a = await emailLog("re_a", "DELIVERED");
    const b = await emailLog("re_b", "DELIVERED");
    await POST(signed({ type: "email.bounced", data: { email_id: "re_a", bounce: { type: "Transient" } } }));
    await POST(signed({ type: "email.failed", data: { email_id: "re_b" } }));
    expect(await statusOf(a.id)).toBe("BOUNCED");
    expect(await statusOf(b.id)).toBe("DELIVERED");
  });

  it("une plainte (spam) désinscrit de la newsletter et coupe le marketing du compte client", async () => {
    const sub = await subscriber("plainte@example.test");
    const user = await customer("plainte@example.test");
    const other = await subscriber("autre@example.test");
    const res = await POST(signed({ type: "email.complained", data: { email_id: "re_x", to: ["Plainte@Example.test"] } }));
    expect(res.status).toBe(200);
    const s = await db.newsletterSubscriber.findUniqueOrThrow({ where: { id: sub.id } });
    expect(s.status).toBe("unsubscribed");
    expect(s.unsubscribedAt).not.toBeNull();
    expect((await db.customerProfile.findUniqueOrThrow({ where: { userId: user.id } })).marketingOptIn).toBe(false);
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { id: other.id } })).status).toBe("confirmed");
  });

  it("un rebond définitif désinscrit ; un rebond temporaire ne désinscrit pas", async () => {
    const hard = await subscriber("hard@example.test");
    const soft = await subscriber("soft@example.test");
    await POST(signed({ type: "email.bounced", data: { email_id: "re_h", to: ["hard@example.test"], bounce: { type: "Permanent", subType: "General" } } }));
    await POST(signed({ type: "email.bounced", data: { email_id: "re_s", to: ["soft@example.test"], bounce: { type: "Transient", subType: "MailboxFull" } } }));
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { id: hard.id } })).status).toBe("unsubscribed");
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { id: soft.id } })).status).toBe("confirmed");
  });

  it("« email.suppressed » désinscrit ; « delivery_delayed » est ignoré", async () => {
    const a = await subscriber("supp@example.test");
    const b = await subscriber("delai@example.test");
    const log = await emailLog("re_delay");
    await POST(signed({ type: "email.suppressed", data: { email_id: "re_supp", to: ["supp@example.test"] } }));
    await POST(signed({ type: "email.delivery_delayed", data: { email_id: "re_delay", to: ["delai@example.test"] } }));
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("unsubscribed");
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("confirmed");
    expect(await statusOf(log.id)).toBe("SENT");
  });
});
