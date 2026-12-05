import { beforeEach, describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { makePendingOrder, makeProduct, resetDb } from "./helpers";
import { applyPurge, previewPurge, retentionPurge, RETENTION_DAYS } from "@/modules/privacy/retention";
import { setSetting } from "@/modules/settings/service";

const DAY = 86_400_000;
const now = new Date("2026-12-05T12:00:00Z");
const ago = (d: number) => new Date(now.getTime() - d * DAY);

beforeEach(resetDb);

/** Pour chaque catégorie : une donnée juste au-delà de la durée (à purger) et une juste en deçà (à garder). */
async function seed() {
  const user = await db.user.create({ data: { email: "client@example.test", name: "Client", emailVerified: true } });
  const product = await makeProduct();
  await db.session.createMany({ data: [
    { token: "old", userId: user.id, expiresAt: ago(2), ipAddress: "203.0.113.1" },
    { token: "live", userId: user.id, expiresAt: new Date(now.getTime() + DAY) },
  ] });
  await db.verification.createMany({ data: [
    { identifier: "a", value: "x", expiresAt: ago(2) },
    { identifier: "b", value: "y", expiresAt: new Date(now.getTime() + DAY) },
  ] });
  await db.rateLimit.createMany({ data: [
    { key: "old", count: 1, lastRequest: BigInt(ago(2).getTime()) },
    { key: "new", count: 1, lastRequest: BigInt(now.getTime()) },
  ] });
  const guestOld = await db.cart.create({ data: { guestToken: "g-old", updatedAt: ago(61), items: { create: { productId: product.id, quantity: 1 } } } });
  await db.cart.create({ data: { guestToken: "g-new", updatedAt: ago(59) } });
  await db.cart.create({ data: { userId: user.id, status: "converted", updatedAt: ago(61) } });
  await db.cart.create({ data: { userId: user.id, status: "active", updatedAt: ago(400) } }); // panier d'un client : gardé
  await db.recentlyViewed.create({ data: { userId: user.id, productId: product.id, viewedAt: ago(91) } });
  await db.newsletterSubscriber.createMany({ data: [
    { email: "pending-old@example.test", status: "pending", createdAt: ago(31) },
    { email: "pending-new@example.test", status: "pending", createdAt: ago(29) },
    { email: "confirmed-old@example.test", status: "confirmed", createdAt: ago(2000) },
    { email: "unsub-old@example.test", status: "unsubscribed", createdAt: ago(2000) },
  ] });
  const mk = (key: string, d: number, status: "SENT" | "FAILED" | "QUEUED", payload: boolean) =>
    db.emailLog.create({ data: { idempotencyKey: key, to: "client@example.test", subject: "S", type: "order_confirmation", status, createdAt: ago(d), payload: payload ? { name: "Client" } : Prisma.DbNull } });
  await mk("payload-old-sent", 31, "SENT", true);
  await mk("payload-new-sent", 29, "SENT", true);
  await mk("payload-old-queued", 31, "QUEUED", true);
  await mk("log-very-old", 396, "SENT", false);
  await db.processedWebhookEvent.createMany({ data: [
    { id: "evt_old", provider: "stripe", type: "x", processedAt: ago(91) },
    { id: "evt_new", provider: "stripe", type: "x", processedAt: ago(89) },
  ] });
  await db.notification.createMany({ data: [
    { type: "t", title: "old", createdAt: ago(366) },
    { type: "t", title: "new", createdAt: ago(364) },
  ] });
  await db.auditLog.createMany({ data: [
    { action: "a", entityType: "X", ipAddress: "203.0.113.2", createdAt: ago(366) },
    { action: "b", entityType: "X", ipAddress: "203.0.113.3", createdAt: ago(364) },
  ] });
  return { guestOld };
}

describe("purge RGPD (durées de conservation)", () => {
  it("l'aperçu compte exactement ce qui dépasse chaque durée, sans rien modifier", async () => {
    await seed();
    const r = await previewPurge(now);
    expect(r).toEqual({ expiredSessions: 1, expiredVerifications: 1, rateLimits: 1, carts: 2, recentlyViewed: 1, unconfirmedNewsletter: 1, emailPayload: 1, emailLog: 1, webhookEvents: 1, notifications: 1, auditIp: 1 });
    expect(await db.session.count()).toBe(2);
    expect(await db.cart.count()).toBe(4);
  });

  it("désactivée par défaut : la tâche planifiée ne supprime rien", async () => {
    await seed();
    const res = await retentionPurge(now);
    expect(res.applied).toBe(false);
    expect(await db.session.count()).toBe(2);
    expect(await db.emailLog.count()).toBe(4);
    expect(await db.auditLog.count({ where: { ipAddress: { not: null } } })).toBe(2);
  });

  it("activée : supprime ou efface uniquement ce qui dépasse la durée", async () => {
    const { guestOld } = await seed();
    await setSetting("privacy", { purgeEnabled: true });
    const res = await retentionPurge(now);
    expect(res.applied).toBe(true);
    expect(await db.session.findMany({ select: { token: true } })).toEqual([{ token: "live" }]);
    expect(await db.verification.count()).toBe(1);
    expect(await db.rateLimit.findMany({ select: { key: true } })).toEqual([{ key: "new" }]);
    expect(await db.cart.findUnique({ where: { id: guestOld.id } })).toBeNull();
    expect(await db.cartItem.count()).toBe(0);
    expect(await db.cart.count()).toBe(2);
    expect(await db.cart.count({ where: { status: "active", userId: { not: null } } })).toBe(1);
    expect(await db.recentlyViewed.count()).toBe(0);
    expect((await db.newsletterSubscriber.findMany({ select: { email: true }, orderBy: { email: "asc" } })).map((s) => s.email)).toEqual(["confirmed-old@example.test", "pending-new@example.test", "unsub-old@example.test"]);
    const logs = await db.emailLog.findMany({ select: { idempotencyKey: true, payload: true }, orderBy: { idempotencyKey: "asc" } });
    expect(logs).toEqual([
      { idempotencyKey: "payload-new-sent", payload: { name: "Client" } },
      { idempotencyKey: "payload-old-queued", payload: { name: "Client" } }, // encore à envoyer : contenu gardé
      { idempotencyKey: "payload-old-sent", payload: null },
    ]);
    expect(await db.processedWebhookEvent.findMany({ select: { id: true } })).toEqual([{ id: "evt_new" }]);
    expect(await db.notification.count()).toBe(1);
    const audits = await db.auditLog.findMany({ select: { action: true, ipAddress: true }, orderBy: { action: "asc" } });
    expect(audits).toEqual([{ action: "a", ipAddress: null }, { action: "b", ipAddress: "203.0.113.3" }]);
  });

  it("ne touche jamais aux commandes, paiements ni comptes, même très anciens ; idempotente", async () => {
    await setSetting("privacy", { purgeEnabled: true });
    const order = await makePendingOrder({ createdAt: ago(4000) });
    const users = await db.user.count();
    await applyPurge(now);
    const second = await applyPurge(now);
    expect(Object.values(second).every((n) => n === 0)).toBe(true);
    expect(await db.order.findUnique({ where: { id: order.order.id } })).not.toBeNull();
    expect(await db.user.count()).toBe(users);
  });

  it("les durées correspondent à la politique de confidentialité", () => {
    expect(RETENTION_DAYS.carts).toBe(60);
    expect(RETENTION_DAYS.auditIp).toBe(365);
    expect(RETENTION_DAYS.emailPayload).toBeGreaterThan(2); // les nouvelles tentatives d'envoi s'arrêtent à 48 h
  });
});
