import { beforeEach, describe, expect, it, vi } from "vitest";

// Aucun e-mail ne part : l'envoi Resend est intercepté.
type Sent = { status: "sent" | "error"; id?: string; error?: string };
const deliver = vi.hoisted(() => vi.fn<(m: { to: string; idempotencyKey: string; headers?: Record<string, string> }) => Promise<Sent>>(async () => ({ status: "sent", id: "re_x" })));
vi.mock("@/integrations/resend/client", () => ({ deliverViaResend: deliver }));

import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { makeProduct, makeStaff, resetDb } from "./helpers";
import { approveCampaign, createCampaign, sendCampaign, sendIntervalMs, unsubscribeHeaders } from "@/modules/newsletter/campaigns";
import { setSetting } from "@/modules/settings/service";

beforeEach(async () => {
  await resetDb();
  deliver.mockClear();
  process.env.RESEND_API_KEY = "re_test_not_real";
  process.env.EMAIL_FROM = "Test <test@example.test>";
});

async function readyCampaign(emails: string[]) {
  const p = await makeProduct();
  await db.product.update({ where: { id: p.id }, data: { status: "PUBLISHED", publishedAt: new Date(Date.now() - 86_400_000) } });
  await db.productImage.create({ data: { productId: p.id, url: "https://example.test/i.jpg", alt: "photo" } });
  for (const email of emails) await db.newsletterSubscriber.create({ data: { email, status: "confirmed", unsubscribeToken: `tok-${email}`, consentAt: new Date() } });
  await setSetting("newsletter", { sendingEnabled: true, maxProducts: 8 });
  const staff = await makeStaff();
  const { campaign } = await createCampaign({ title: "T", subject: "S", kind: "new_published", sinceDays: 30, categorySlugs: [] }, staff.id);
  await approveCampaign(campaign.id, staff.id);
  return { campaign, staff };
}

describe("newsletter : envoi", () => {
  it("chaque message porte List-Unsubscribe (lien personnel) et List-Unsubscribe-Post one-click", async () => {
    const { campaign, staff } = await readyCampaign(["a@example.test", "b@example.test"]);
    const res = await sendCampaign(campaign.id, staff.id);
    expect(res).toEqual({ recipients: 2, delivered: 2 });
    for (const [msg] of deliver.mock.calls) {
      expect(msg.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
      expect(msg.headers?.["List-Unsubscribe"]).toBe(`<${siteUrl()}/api/newsletter/unsubscribe?t=${encodeURIComponent(`tok-${msg.to}`)}&c=${campaign.id}>`);
    }
  });

  it("le lien de l'en-tête désinscrit réellement (POST one-click)", async () => {
    await db.newsletterSubscriber.create({ data: { email: "c@example.test", status: "confirmed", unsubscribeToken: "tok-c", consentAt: new Date() } });
    const header = unsubscribeHeaders("http://localhost:3000", "tok-c")["List-Unsubscribe"];
    const url = header.slice(1, -1);
    const { POST } = await import("@/app/api/newsletter/unsubscribe/route");
    expect((await POST(new Request(url, { method: "POST", body: "List-Unsubscribe=One-Click" }))).status).toBe(200);
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: "c@example.test" } })).status).toBe("unsubscribed");
  });

  it("limite de débit : une seule nouvelle tentative, avec la même clé d'idempotence", async () => {
    const { campaign, staff } = await readyCampaign(["d@example.test"]);
    deliver.mockResolvedValueOnce({ status: "error", error: "rate_limit_exceeded: Too many requests" });
    const res = await sendCampaign(campaign.id, staff.id);
    expect(res.delivered).toBe(1);
    expect(deliver).toHaveBeenCalledTimes(2);
    const [[first], [second]] = deliver.mock.calls as unknown as [[{ idempotencyKey: string }], [{ idempotencyKey: string }]];
    expect(second.idempotencyKey).toBe(first.idempotencyKey);
  });

  it("une autre erreur n'est pas retentée", async () => {
    const { campaign, staff } = await readyCampaign(["e@example.test"]);
    deliver.mockResolvedValueOnce({ status: "error", error: "validation_error: invalid to" });
    const res = await sendCampaign(campaign.id, staff.id);
    expect(res.delivered).toBe(0);
    expect(deliver).toHaveBeenCalledTimes(1);
  });

  it("un abonné désinscrit (plainte, rebond) ne reçoit plus rien", async () => {
    const { campaign, staff } = await readyCampaign(["f@example.test", "g@example.test"]);
    await db.newsletterSubscriber.update({ where: { email: "g@example.test" }, data: { status: "unsubscribed" } });
    const res = await sendCampaign(campaign.id, staff.id);
    expect(res.recipients).toBe(1);
    expect(deliver.mock.calls.map(([m]) => m.to)).toEqual(["f@example.test"]);
  });

  it("intervalle entre envois : 550 ms par défaut hors tests, réglable, borné", () => {
    const prev = { i: process.env.NEWSLETTER_SEND_INTERVAL_MS, n: process.env.NODE_ENV };
    const set = (k: string, v: string | undefined) => (v === undefined ? delete (process.env as Record<string, string | undefined>)[k] : ((process.env as Record<string, string | undefined>)[k] = v));
    try {
      set("NEWSLETTER_SEND_INTERVAL_MS", undefined);
      expect(sendIntervalMs()).toBe(0);
      set("NODE_ENV", "production");
      expect(sendIntervalMs()).toBe(550);
      set("NEWSLETTER_SEND_INTERVAL_MS", "250");
      expect(sendIntervalMs()).toBe(250);
      set("NEWSLETTER_SEND_INTERVAL_MS", "999999");
      expect(sendIntervalMs()).toBe(10_000);
      set("NEWSLETTER_SEND_INTERVAL_MS", "abc");
      expect(sendIntervalMs()).toBe(550);
    } finally {
      set("NEWSLETTER_SEND_INTERVAL_MS", prev.i);
      set("NODE_ENV", prev.n);
    }
  });
});
