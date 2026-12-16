import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Webhook } from "svix";

// Aucun e-mail ne part : l'envoi Resend est intercepté (identifiants Resend uniques comme en réel).
type Sent = { status: "sent" | "error" | "blocked"; id?: string; error?: string };
let seq = 0;
const deliver = vi.hoisted(() => vi.fn<(m: { to: string; subject: string; html: string; text?: string; idempotencyKey: string; headers?: Record<string, string> }) => Promise<Sent>>());
vi.mock("@/integrations/resend/client", () => ({ deliverViaResend: deliver }));

import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { makeProduct, makeStaff, resetDb } from "./helpers";
import { approveCampaign, campaignStats, createCampaign, dispatchDueCampaigns, previewCampaign, sendCampaign, sendTestEmail, testRecipientAllowed, updateCampaign } from "@/modules/newsletter/campaigns";
import { unsubscribe } from "@/modules/newsletter/subscribers";
import { setSetting, getSetting } from "@/modules/settings/service";

const SECRET = `whsec_${Buffer.from("resend-test-secret-not-real-000000").toString("base64")}`;
const signed = (payload: object) => {
  const body = JSON.stringify(payload);
  const id = `msg_${Math.random().toString(36).slice(2)}`;
  const at = new Date();
  return new Request("http://localhost/api/webhooks/resend", { method: "POST", body, headers: { "svix-id": id, "svix-timestamp": String(Math.floor(at.getTime() / 1000)), "svix-signature": new Webhook(SECRET).sign(id, at, body) } });
};

beforeAll(() => {
  process.env.RESEND_WEBHOOK_SECRET = SECRET;
});

beforeEach(async () => {
  await resetDb();
  deliver.mockReset();
  deliver.mockImplementation(async () => ({ status: "sent", id: `re_${++seq}` }));
  process.env.RESEND_API_KEY = "re_test_not_real";
  process.env.EMAIL_FROM = "QuickShipDeals <newsletter@example.test>";
  delete process.env.NEWSLETTER_TEST_RECIPIENTS;
});

async function publishedProduct(name: string, priceCents = 2990) {
  const p = await makeProduct({ priceCents });
  await db.product.update({ where: { id: p.id }, data: { name, status: "PUBLISHED", publishedAt: new Date(Date.now() - 86_400_000) } });
  await db.productImage.create({ data: { productId: p.id, url: `https://cdn.example.test/${p.id}.jpg`, alt: `Photo ${name}` } });
  return p;
}

async function setup(opts: { subscribers?: string[]; sendingEnabled?: boolean; template?: "nouveautes" | "promotions" | "selection" | "saison" } = {}) {
  const products = [await publishedProduct("Lampe <LED> & veilleuse", 2490), await publishedProduct("Sac isotherme", 1990)];
  for (const email of opts.subscribers ?? []) await db.newsletterSubscriber.create({ data: { email, status: "confirmed", unsubscribeToken: `tok-${email}`, consentAt: new Date() } });
  await setSetting("newsletter", { sendingEnabled: opts.sendingEnabled ?? true, maxProducts: 8 });
  await db.shippingRate.create({ data: { name: "Livraison standard", priceCents: 490, freeAboveCents: 4900, countries: ["FR"], isActive: true } });
  const staff = await makeStaff();
  const { campaign } = await createCampaign({ title: "Test", subject: "Nos nouveautés", kind: "new_published", sinceDays: 30, categorySlugs: [], template: opts.template ?? "nouveautes" }, staff.id);
  return { campaign, staff, products };
}

describe("newsletter professionnelle : rendu", () => {
  it("gabarit complet : logo, bannière, produits réels, livraison des réglages, pied légal, liens, version texte", async () => {
    const { campaign } = await setup();
    await setSetting("business", { ...(await getSetting("business")), legalName: "QSD SAS", siret: "12345678900011", vatNumber: "FR55981011810", email: "quickshipdeal@gmail.com", contactAddress: "1 rue de Test, 75001 Paris" });
    const pv = await previewCampaign(campaign.id);
    const url = siteUrl();
    expect(pv.html).toContain(`${url}/logo.png`);
    expect(pv.html).toContain(`${url}/newsletter/banniere-nouveautes.jpg`);
    expect(pv.html).toContain("Lampe &lt;LED&gt; &amp; veilleuse"); // échappement
    expect(pv.html).not.toContain("<LED>");
    expect(pv.html).toContain("24,90");
    expect(pv.html).toContain("Découvrir le produit");
    expect(pv.html).toContain("Découvrir la boutique");
    expect(pv.html).toMatch(/Livraison offerte dès 49,00/);
    expect(pv.html).toContain("4,90");
    for (const p of ["/cgv", "/mentions-legales", "/confidentialite", "/livraison", "/retours"]) expect(pv.html).toContain(`${url}${p}`);
    expect(pv.html).toContain("/newsletter/desinscription?t=apercu");
    expect(pv.html).toContain("/newsletter/preferences?t=apercu");
    expect(pv.html).toContain("SIRET 12345678900011");
    expect(pv.html).toContain("TVA FR55981011810");
    expect(pv.html).toContain("quickshipdeal@gmail.com");
    expect(pv.html).toContain(`utm_campaign=${campaign.id}`);
    expect(pv.html).not.toMatch(/undefined|null|NaN/);
    expect(pv.html).not.toMatch(/<link\b|<script\b/i); // aucun CSS ni script externe
    expect(pv.html).not.toMatch(/DigiProgTech/i);
    // Réseaux sociaux absents tant qu'ils ne sont pas configurés.
    expect(pv.html).not.toMatch(/Instagram|Facebook/);
    // Version texte
    expect(pv.text).toContain("Sac isotherme : 19,90");
    expect(pv.text).toContain("Se désinscrire : ");
    expect(pv.text).toContain("Livraison offerte dès 49,00");
    expect(pv.text).not.toMatch(/<(a|table|td|p|span|img|br)\b/i);
  });

  it("réseaux sociaux affichés uniquement s'ils sont renseignés (https)", async () => {
    const { campaign } = await setup();
    await setSetting("business", { ...(await getSetting("business")), instagramUrl: "https://www.instagram.com/quickshipdeals" });
    const pv = await previewCampaign(campaign.id);
    expect(pv.html).toContain("https://www.instagram.com/quickshipdeals");
    expect(pv.html).not.toContain("Facebook");
  });

  it("offres : seules les promotions et codes actifs apparaissent, jamais une offre expirée", async () => {
    const { campaign, staff } = await setup({ template: "promotions" });
    const now = Date.now();
    const live = await db.coupon.create({ data: { code: "NOEL5", description: "5 € offerts", type: "FIXED", value: 500, minSubtotalCents: 4900, isActive: true, endsAt: new Date(now + 86_400_000) } });
    const expired = await db.coupon.create({ data: { code: "VIEUX", type: "PERCENT", value: 1000, isActive: true, endsAt: new Date(now - 1000) } });
    const promo = await db.promotion.create({ data: { name: "Hiver", type: "PERCENT", value: 1500, startsAt: new Date(now - 1000), isActive: true } });
    await updateCampaign(campaign.id, { couponIds: [live.id, expired.id], promotionIds: [promo.id] }, staff.id);
    let pv = await previewCampaign(campaign.id);
    expect(pv.html).toContain("NOEL5");
    expect(pv.html).toContain("dès 49,00");
    expect(pv.html).not.toContain("VIEUX");
    expect(pv.html).toContain("−15 %");
    expect(pv.droppedOffers).toBe(1);
    // Modèle promotions : le bloc offres vient avant les produits.
    expect(pv.html.indexOf("Offres et avantages")).toBeLessThan(pv.html.indexOf("Produits en promotion"));
    await db.coupon.update({ where: { id: live.id }, data: { isActive: false } });
    pv = await previewCampaign(campaign.id);
    expect(pv.html).not.toContain("NOEL5");
  });

  it("offres : seuls les codes explicitement cochés apparaissent ; décocher retire le code de l'e-mail et du test", async () => {
    const { campaign, staff } = await setup();
    const end = new Date(Date.now() + 86_400_000);
    const [n5, n10, liv] = await Promise.all([
      db.coupon.create({ data: { code: "NOEL5", type: "FIXED", value: 500, minSubtotalCents: 4900, isActive: true, endsAt: end } }),
      db.coupon.create({ data: { code: "NOEL10", type: "PERCENT", value: 1000, minSubtotalCents: 7900, isActive: true, endsAt: end } }),
      db.coupon.create({ data: { code: "LIVRAISONNOEL", type: "FREE_SHIPPING", value: 0, minSubtotalCents: 2500, isActive: true, endsAt: end } }),
    ]);
    // Aucun code coché : aucun code dans l'e-mail, même actifs.
    let pv = await previewCampaign(campaign.id);
    for (const code of ["NOEL5", "NOEL10", "LIVRAISONNOEL"]) expect(pv.html).not.toContain(code);
    // Un seul coché.
    await updateCampaign(campaign.id, { couponIds: [n10.id] }, staff.id);
    pv = await previewCampaign(campaign.id);
    expect(pv.html).toContain("NOEL10");
    expect(pv.html).not.toContain("NOEL5<");
    expect(pv.html).not.toContain("LIVRAISONNOEL");
    // Tout décoché (formulaire envoyé sans case) : plus aucun code, ni dans l'aperçu ni dans le test.
    await updateCampaign(campaign.id, { couponIds: [] }, staff.id);
    pv = await previewCampaign(campaign.id);
    expect(pv.offers).toHaveLength(0);
    await sendTestEmail(campaign.id, staff.email, { id: staff.id, email: staff.email });
    const sent = deliver.mock.calls.at(-1)![0];
    for (const code of ["NOEL5", "NOEL10", "LIVRAISONNOEL"]) { expect(sent.html).not.toContain(code); expect(sent.text).not.toContain(code); }
    void n5; void liv;
  });

  it("livraison : un code livraison offerte dès 25 € est présenté comme une exception au seuil général de 49 €", async () => {
    const { campaign, staff } = await setup();
    const liv = await db.coupon.create({ data: { code: "LIVRAISONNOEL", type: "FREE_SHIPPING", value: 0, minSubtotalCents: 2500, isActive: true, endsAt: new Date(Date.now() + 86_400_000) } });
    await updateCampaign(campaign.id, { couponIds: [liv.id] }, staff.id);
    const pv = await previewCampaign(campaign.id);
    expect(pv.html).toContain("LIVRAISONNOEL");
    expect(pv.html).toContain("au lieu de 49,00");
    expect(pv.html).toContain("Sans code : livraison offerte dès 49");
    expect(pv.text).toContain("Un code par commande");
  });

  it("les 4 modèles produisent un e-mail valide avec leurs textes par défaut", async () => {
    for (const t of ["nouveautes", "promotions", "selection", "saison"] as const) {
      await resetDb();
      const { campaign, products } = await setup({ template: t });
      await updateCampaign(campaign.id, { selectionProductIds: [products[0]!.id] }, (await makeStaff()).id);
      const pv = await previewCampaign(campaign.id);
      expect(pv.campaign.template).toBe(t);
      expect(pv.html).toContain(`banniere-${t}.jpg`);
      expect(pv.html).toContain(pv.campaign.heroTitle!);
      expect(pv.text.length).toBeGreaterThan(200);
    }
  });
});

describe("newsletter professionnelle : envoi, verrou et statistiques", () => {
  it("verrou : aucun envoi aux abonnés tant que l'envoi n'est pas activé (même approuvée et programmée)", async () => {
    const { campaign, staff } = await setup({ subscribers: ["a@example.test"], sendingEnabled: false });
    await approveCampaign(campaign.id, staff.id);
    await db.newsletterCampaign.update({ where: { id: campaign.id }, data: { scheduledAt: new Date(Date.now() - 60_000) } });
    await expect(sendCampaign(campaign.id, staff.id)).rejects.toThrow(/Envoi impossible/);
    const r = await dispatchDueCampaigns();
    expect(r.skipped).toBe(true);
    expect(deliver).not.toHaveBeenCalled();
  });

  it("verrou : Resend non configuré = aucun envoi", async () => {
    const { campaign, staff } = await setup({ subscribers: ["a@example.test"] });
    process.env.RESEND_API_KEY = "";
    await approveCampaign(campaign.id, staff.id);
    await expect(sendCampaign(campaign.id, staff.id)).rejects.toThrow(/Resend non configuré/);
    expect(deliver).not.toHaveBeenCalled();
  });

  it("programmation : la maintenance envoie une campagne approuvée et échue quand l'envoi est activé", async () => {
    const { campaign, staff } = await setup({ subscribers: ["a@example.test"] });
    await approveCampaign(campaign.id, staff.id);
    await db.newsletterCampaign.update({ where: { id: campaign.id }, data: { scheduledAt: new Date(Date.now() - 60_000) } });
    const r = await dispatchDueCampaigns();
    expect(r.sent).toBe(1);
    expect((await db.newsletterCampaign.findUniqueOrThrow({ where: { id: campaign.id } })).status).toBe("sent");
  });

  it("envoi : HTML + texte, liens personnels, uniquement aux confirmés, statistiques via webhook Resend", async () => {
    const { campaign, staff } = await setup({ subscribers: ["a@example.test", "b@example.test"] });
    await db.newsletterSubscriber.create({ data: { email: "pending@example.test", status: "pending", unsubscribeToken: "tok-p" } });
    await db.newsletterSubscriber.create({ data: { email: "parti@example.test", status: "unsubscribed", unsubscribeToken: "tok-u" } });
    await approveCampaign(campaign.id, staff.id);
    const res = await sendCampaign(campaign.id, staff.id);
    expect(res).toEqual({ recipients: 2, delivered: 2 });
    const tos = deliver.mock.calls.map(([m]) => m.to).sort();
    expect(tos).toEqual(["a@example.test", "b@example.test"]);
    const [first] = deliver.mock.calls[0]!;
    expect(first.text).toContain(`/newsletter/desinscription?t=tok-${first.to.replace("@", "%40")}&c=${campaign.id}`);
    expect(first.html).toContain(`t=tok-${first.to.replace("@", "%40")}`);

    const { POST } = await import("@/app/api/webhooks/resend/route");
    const d = await db.newsletterDelivery.findFirstOrThrow({ where: { campaignId: campaign.id, email: "a@example.test" } });
    for (const type of ["email.delivered", "email.opened", "email.clicked", "email.opened"]) {
      expect((await POST(signed({ type, data: { email_id: d.resendId, from: process.env.EMAIL_FROM, to: ["a@example.test"] } }))).status).toBe(200);
    }
    const stats = await campaignStats(campaign.id);
    expect(stats).toMatchObject({ sent: 2, delivered: 1, opened: 1, clicked: 1, openRate: 50, clickRate: 50 });

    // Désinscription depuis l'e-mail : attribuée à la campagne, plus aucun envoi ensuite.
    await unsubscribe("tok-b@example.test", new Date(), campaign.id);
    expect((await campaignStats(campaign.id)).unsubscribed).toBe(1);
    const { campaign: c2 } = await createCampaign({ title: "T2", subject: "S2", kind: "new_published", sinceDays: 30, categorySlugs: [] }, staff.id);
    await approveCampaign(c2.id, staff.id);
    deliver.mockClear();
    await sendCampaign(c2.id, staff.id);
    expect(deliver.mock.calls.map(([m]) => m.to)).toEqual(["a@example.test"]);
  });

  it("aucun abonné confirmé : rien ne part, la campagne n'est pas marquée « envoyée »", async () => {
    const { campaign, staff } = await setup({ subscribers: [] });
    await approveCampaign(campaign.id, staff.id);
    await expect(sendCampaign(campaign.id, staff.id)).rejects.toThrow(/Aucun abonné confirmé/);
    expect((await db.newsletterCampaign.findUniqueOrThrow({ where: { id: campaign.id } })).status).toBe("approved");
    expect(deliver).not.toHaveBeenCalled();
  });

  it("reprise d'un envoi interrompu : aucun abonné ne reçoit deux fois", async () => {
    const { campaign, staff } = await setup({ subscribers: ["a@example.test", "b@example.test"] });
    await approveCampaign(campaign.id, staff.id);
    await db.newsletterDelivery.create({ data: { campaignId: campaign.id, email: "a@example.test", status: "sent", resendId: "re_old" } });
    await db.newsletterCampaign.update({ where: { id: campaign.id }, data: { status: "sending" } });
    await db.$executeRaw`UPDATE "NewsletterCampaign" SET "updatedAt" = now() - interval '20 minutes' WHERE id = ${campaign.id}`;
    const r = await sendCampaign(campaign.id, staff.id);
    expect(deliver.mock.calls.map(([m]) => m.to)).toEqual(["b@example.test"]);
    expect(r.delivered).toBe(2);
  });

  it("e-mail de test : jamais aux abonnés, adresse limitée à l'admin ou à la liste de test, objet [TEST]", async () => {
    const { campaign, staff } = await setup({ subscribers: ["a@example.test"], sendingEnabled: false });
    await expect(sendTestEmail(campaign.id, "inconnu@example.test", { id: staff.id, email: staff.email })).rejects.toThrow(/non autorisée/);
    await expect(sendTestEmail(campaign.id, "a@example.test", { id: staff.id, email: staff.email })).rejects.toThrow(/non autorisée/);
    await sendTestEmail(campaign.id, staff.email, { id: staff.id, email: staff.email });
    expect(deliver).toHaveBeenCalledTimes(1);
    const [m] = deliver.mock.calls[0]!;
    expect(m.to).toBe(staff.email);
    expect(m.subject).toMatch(/^\[TEST\] /);
    expect(m.headers).toBeUndefined();
    expect(m.html).toContain("t=apercu");
    // Le statut de la campagne n'a pas bougé et aucun envoi n'est compté.
    expect((await db.newsletterCampaign.findUniqueOrThrow({ where: { id: campaign.id } })).status).toBe("draft");
    expect(await db.newsletterDelivery.count()).toBe(0);
    process.env.NEWSLETTER_TEST_RECIPIENTS = "test-brian@example.test";
    expect(testRecipientAllowed("test-brian@example.test", null)).toBe(true);
    expect(testRecipientAllowed("x@example.test", null)).toBe(false);
  });
});
