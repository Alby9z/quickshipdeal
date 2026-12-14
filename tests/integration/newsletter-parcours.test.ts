import { beforeEach, describe, expect, it, vi } from "vitest";

// Aucun e-mail ne part : Resend est intercepté.
const deliver = vi.hoisted(() => vi.fn<(m: { to: string; subject: string; html: string; text?: string }) => Promise<{ status: "sent"; id: string }>>(async () => ({ status: "sent" as const, id: `re_${Math.random()}` })));
vi.mock("@/integrations/resend/client", () => ({ deliverViaResend: deliver }));

import { db } from "@/lib/db";
import { makeProduct, makeStaff, resetDb } from "./helpers";
import { confirmSubscription, subscribe, RESEND_CONFIRM_AFTER_MS } from "@/modules/newsletter/subscribers";
import { createCampaign, sendTestEmail, TEST_TOKEN } from "@/modules/newsletter/campaigns";
import { prepareAutoCampaign } from "@/modules/newsletter/automation";
import { renderEmail } from "@/modules/emails/templates";
import { getSetting, setSetting } from "@/modules/settings/service";

beforeEach(async () => {
  await resetDb();
  deliver.mockClear();
  process.env.RESEND_API_KEY = "re_test_not_real";
  process.env.EMAIL_FROM = "QuickShipDeals <newsletter@example.test>";
});

async function published(daysAgo = 1) {
  const p = await makeProduct();
  await db.product.update({ where: { id: p.id }, data: { status: "PUBLISHED", publishedAt: new Date(Date.now() - daysAgo * 86_400_000) } });
  await db.productImage.create({ data: { productId: p.id, url: "https://cdn.example.test/i.jpg", alt: "photo" } });
  return p;
}

describe("inscription : double opt-in, doublons, bienvenue", () => {
  it("une même adresse = une seule fiche ; pas de nouvel e-mail de confirmation pendant 10 min", async () => {
    const t0 = new Date();
    const a = await subscribe("client@example.test", "footer", "1.2.3.4", t0);
    expect(a.token).toBeTruthy();
    const b = await subscribe("client@example.test", "accueil", "1.2.3.4", new Date(t0.getTime() + 60_000));
    expect(b.token).toBeNull();
    expect(await db.newsletterSubscriber.count({ where: { email: "client@example.test" } })).toBe(1);
    // Le premier lien reste valable.
    expect((await confirmSubscription(a.token!)).ok).toBe(true);
  });

  it("après 10 min, un nouveau lien peut être demandé ; une adresse confirmée ne reçoit plus de lien", async () => {
    const t0 = new Date(Date.now() - RESEND_CONFIRM_AFTER_MS - 60_000);
    await subscribe("c2@example.test", "page", null, t0);
    await db.newsletterSubscriber.update({ where: { email: "c2@example.test" }, data: { updatedAt: t0 } });
    const again = await subscribe("c2@example.test", "page", null);
    expect(again.token).toBeTruthy();
    expect((await confirmSubscription(again.token!)).ok).toBe(true);
    expect(await subscribe("c2@example.test", "page", null)).toEqual({ token: null, alreadyConfirmed: true });
  });

  it("confirmation : statut confirmé une seule fois (justConfirmed), preuves de consentement conservées", async () => {
    const { token } = await subscribe("c3@example.test", "boutique", "9.9.9.9");
    const r1 = await confirmSubscription(token!);
    const r2 = await confirmSubscription(token!);
    expect(r1.ok && r1.justConfirmed).toBe(true);
    expect(r2.ok && r2.justConfirmed).toBe(false);
    const s = await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: "c3@example.test" } });
    expect(s).toMatchObject({ status: "confirmed", consentSource: "boutique", consentIp: "9.9.9.9" });
    expect(s.consentText).toMatch(/J'accepte/);
    expect(s.consentAt).not.toBeNull();
  });

  it("e-mails de confirmation et de bienvenue : liens présents, aucune promesse inventée", () => {
    const ctx = { siteUrl: "https://quickshipdeals.example", business: {} as never };
    const c = renderEmail("newsletter_confirm", { url: "https://quickshipdeals.example/newsletter/confirmation?t=abc" }, ctx);
    expect(c.html).toContain("confirmation?t=abc");
    expect(c.html).toContain("48 heures");
    const w = renderEmail("newsletter_welcome", { preferencesUrl: "https://q/pref?t=x", unsubscribeUrl: "https://q/desinscription?t=x" }, ctx);
    expect(w.html).toContain("pref?t=x");
    expect(w.html).toContain("desinscription?t=x");
  });
});

describe("e-mail de test : liens de désinscription", () => {
  it("adresse non abonnée : liens d'exemple ; adresse abonnée confirmée : ses vrais liens personnels", async () => {
    await published();
    const staff = await makeStaff();
    const { campaign } = await createCampaign({ title: "T", subject: "S", kind: "new_published", sinceDays: 30, categorySlugs: [] }, staff.id);
    await sendTestEmail(campaign.id, staff.email, { id: staff.id, email: staff.email });
    expect(deliver.mock.calls.at(-1)![0].html).toContain(`desinscription?t=${TEST_TOKEN}`);
    await db.newsletterSubscriber.create({ data: { email: staff.email, status: "confirmed", unsubscribeToken: "vrai-jeton", consentAt: new Date() } });
    await sendTestEmail(campaign.id, staff.email, { id: staff.id, email: staff.email });
    const html = deliver.mock.calls.at(-1)![0].html;
    expect(html).toContain("desinscription?t=vrai-jeton");
    expect(html).not.toContain("&amp;c="); // pas d'identifiant de campagne : un test ne compte pas dans les statistiques
  });
});

describe("newsletters périodiques : brouillon automatique uniquement", () => {
  // Mardi 15/12/2026 10 h à Paris = 09:00 UTC.
  const tuesday10 = new Date("2026-12-15T09:00:00Z");

  it("désactivée par défaut : rien n'est créé", async () => {
    await published();
    expect((await prepareAutoCampaign(tuesday10)).status).toBe("disabled");
    expect(await db.newsletterCampaign.count()).toBe(0);
  });

  it("activée : un seul brouillon par période, jamais approuvé ni envoyé, aucun e-mail", async () => {
    await published();
    await db.newsletterSubscriber.create({ data: { email: "abonne@example.test", status: "confirmed", unsubscribeToken: "t1", consentAt: new Date() } });
    const s = await getSetting("newsletter");
    await setSetting("newsletter", { ...s, sendingEnabled: true, autoDraft: { enabled: true, frequency: "hebdomadaire", weekday: 2, hour: 9, template: "nouveautes" } });
    expect((await prepareAutoCampaign(new Date("2026-12-15T07:00:00Z"))).status).toBe("not_due"); // 8 h à Paris
    expect((await prepareAutoCampaign(new Date("2026-12-14T09:00:00Z"))).status).toBe("not_due"); // lundi
    const r = await prepareAutoCampaign(tuesday10);
    expect(r.status).toBe("draft_created");
    expect((await prepareAutoCampaign(new Date(tuesday10.getTime() + 3_600_000))).status).toBe("already_done");
    const c = await db.newsletterCampaign.findFirstOrThrow();
    expect(c.status).toBe("draft");
    expect(c.approvedAt).toBeNull();
    expect(c.productIds.length).toBe(1);
    expect(deliver).not.toHaveBeenCalled();
    expect(await db.newsletterDelivery.count()).toBe(0);
  });

  it("aucun produit réel : aucun brouillon vide", async () => {
    await published(60); // trop ancien pour « nouveautés de la semaine »
    const s = await getSetting("newsletter");
    await setSetting("newsletter", { ...s, autoDraft: { enabled: true, frequency: "hebdomadaire", weekday: 2, hour: 9, template: "nouveautes" } });
    expect((await prepareAutoCampaign(tuesday10)).status).toBe("no_products");
    expect(await db.newsletterCampaign.count()).toBe(0);
  });
});
