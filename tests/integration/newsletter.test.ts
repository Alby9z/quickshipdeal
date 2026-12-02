import { beforeEach, describe, expect, it, vi } from "vitest";

// Aucun e-mail ne doit partir pendant les tests : l'envoi Resend est intercepté et compté.
const deliver = vi.hoisted(() => vi.fn(async () => ({ status: "sent" as const })));
vi.mock("@/integrations/resend/client", () => ({ deliverViaResend: deliver }));

import { db } from "@/lib/db";
import { makeProduct, makeStaff, resetDb } from "./helpers";
import { confirmSubscription, confirmedSubscribersCsv, subscribe, unsubscribe, updatePreferences, findByPreferenceToken, CONFIRM_TTL_HOURS } from "@/modules/newsletter/subscribers";
import { selectCampaignProducts } from "@/modules/newsletter/selection";
import { approveCampaign, createCampaign, dispatchDueCampaigns, previewCampaign, scheduleCampaign, sendCampaign, updateCampaign } from "@/modules/newsletter/campaigns";
import { setSetting, getSetting } from "@/modules/settings/service";

beforeEach(async () => {
  await resetDb();
  deliver.mockClear();
});

const day = 86_400_000;
const ago = (d: number) => new Date(Date.now() - d * day);

async function publishable(opts: { publishedDaysAgo?: number } = {}) {
  const p = await makeProduct();
  await db.product.update({ where: { id: p.id }, data: { status: "PUBLISHED", publishedAt: ago(opts.publishedDaysAgo ?? 2) } });
  await db.productImage.create({ data: { productId: p.id, url: "https://example.test/i.jpg", alt: "photo" } });
  return p;
}

describe("newsletter : abonnés", () => {
  it("double opt-in : en attente, puis confirmé par le lien", async () => {
    const { token } = await subscribe("a@example.test", "accueil", "127.0.0.1");
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: "a@example.test" } })).status).toBe("pending");
    const r = await confirmSubscription(token!);
    expect(r.ok).toBe(true);
    const sub = await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: "a@example.test" } });
    expect(sub.status).toBe("confirmed");
    expect(sub.consentAt).not.toBeNull();
    expect(sub.consentSource).toBe("accueil");
    expect(sub.consentText).toMatch(/Désinscription/);
  });

  it("lien de confirmation expiré refusé", async () => {
    const t0 = new Date();
    const { token } = await subscribe("b@example.test", "footer", null, t0);
    const later = new Date(t0.getTime() + (CONFIRM_TTL_HOURS + 1) * 3_600_000);
    expect(await confirmSubscription(token!, later)).toEqual({ ok: false, reason: "expired" });
    expect(await confirmSubscription("inconnu")).toEqual({ ok: false, reason: "invalid" });
  });

  it("désinscription et préférences (aucun thème = désinscription)", async () => {
    const { token } = await subscribe("c@example.test", "boutique", null);
    const { subscriber } = (await confirmSubscription(token!)) as { subscriber: { unsubscribeToken: string } };
    expect(await findByPreferenceToken(subscriber.unsubscribeToken)).not.toBeNull();
    await updatePreferences(subscriber.unsubscribeToken, { topics: ["promotions"], categories: [], frequency: "mensuelle" });
    let s = await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: "c@example.test" } });
    expect(s.status).toBe("confirmed");
    await updatePreferences(subscriber.unsubscribeToken, { topics: [], categories: [], frequency: "mensuelle" });
    s = await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: "c@example.test" } });
    expect(s.status).toBe("unsubscribed");

    const { token: t2 } = await subscribe("d@example.test", "page", null);
    const { subscriber: s2 } = (await confirmSubscription(t2!)) as { subscriber: { unsubscribeToken: string } };
    expect(await unsubscribe(s2.unsubscribeToken)).toBe(true);
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: "d@example.test" } })).status).toBe("unsubscribed");
  });

  it("l'export ne contient que les abonnés confirmés", async () => {
    const { token } = await subscribe("ok@example.test", "accueil", null);
    await confirmSubscription(token!);
    await subscribe("attente@example.test", "accueil", null);
    const { count, csv } = await confirmedSubscribersCsv();
    expect(count).toBe(1);
    expect(csv).toContain("ok@example.test");
    expect(csv).not.toContain("attente@example.test");
  });
});

describe("newsletter : sélection catalogue et campagnes", () => {
  it("ne propose jamais de brouillon, de produit épuisé ou supprimé ; un import n'envoie rien", async () => {
    const ok = await publishable();
    const draft = await makeProduct();
    await db.product.update({ where: { id: draft.id }, data: { status: "DRAFT" } });
    const out = await publishable();
    await db.product.update({ where: { id: out.id }, data: { availability: "OUT_OF_STOCK" } });
    const deleted = await publishable();
    await db.product.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });

    const ids = (await selectCampaignProducts({ kind: "new_imported", sinceDays: 30 })).map((p) => p.id);
    expect(ids).toEqual([ok.id]);
    const pub = (await selectCampaignProducts({ kind: "new_published", sinceDays: 30 })).map((p) => p.id);
    expect(pub).toEqual([ok.id]);
    expect(await db.emailLog.count()).toBe(0);
    expect(deliver).not.toHaveBeenCalled();
  });

  it("envoi refusé tant que l'envoi n'est pas activé ; modification = retour en brouillon", async () => {
    const staff = await makeStaff();
    await publishable();
    const { token } = await subscribe("e@example.test", "accueil", null);
    await confirmSubscription(token!);
    const { campaign } = await createCampaign({ title: "Nouveautés", subject: "Les nouveautés", kind: "new_published", sinceDays: 30, categorySlugs: [] }, staff.id);
    expect(campaign.productIds).toHaveLength(1);

    const preview = await previewCampaign(campaign.id);
    expect(preview.html).toContain("desinscription");

    await approveCampaign(campaign.id, staff.id);
    expect((await db.newsletterCampaign.findUniqueOrThrow({ where: { id: campaign.id } })).status).toBe("approved");
    await expect(sendCampaign(campaign.id, staff.id)).rejects.toThrow(/Envoi impossible/);

    await scheduleCampaign(campaign.id, new Date(Date.now() + 3_600_000), staff.id);
    const res = await dispatchDueCampaigns(new Date(Date.now() + 2 * 3_600_000));
    expect(res.skipped).toBe(true);
    expect(deliver).not.toHaveBeenCalled();

    await updateCampaign(campaign.id, { subject: "Objet modifié" }, staff.id);
    const c = await db.newsletterCampaign.findUniqueOrThrow({ where: { id: campaign.id } });
    expect(c.status).toBe("draft");
    expect(c.approvedAt).toBeNull();
  });

  it("l'envoi reste désactivé par défaut", async () => {
    expect((await getSetting("newsletter")).sendingEnabled).toBe(false);
    await setSetting("newsletter", { sendingEnabled: true, maxProducts: 8 });
    // Même activé, sans Resend configuré, l'envoi reste bloqué.
    const prev = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    const staff = await makeStaff();
    await publishable();
    const { campaign } = await createCampaign({ title: "T", subject: "S", kind: "new_published", sinceDays: 30, categorySlugs: [] }, staff.id);
    await approveCampaign(campaign.id, staff.id);
    await expect(sendCampaign(campaign.id, staff.id)).rejects.toThrow(/Resend non configuré/);
    if (prev) process.env.RESEND_API_KEY = prev;
    expect(deliver).not.toHaveBeenCalled();
  });
});
