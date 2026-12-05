import { beforeEach, describe, expect, it, vi } from "vitest";

// Aucun e-mail réel : l'envoi Resend est intercepté ; chaque test choisit la réponse.
type DeliverResult = { status: "sent"; id: string } | { status: "error"; error: string } | { status: "not_configured" };
const deliver = vi.hoisted(() => vi.fn(async (): Promise<DeliverResult> => ({ status: "sent", id: `re_${Math.random().toString(36).slice(2)}` })));
vi.mock("@/integrations/resend/client", () => ({ deliverViaResend: deliver }));

import { db } from "@/lib/db";
import { resetDb } from "./helpers";
import { retryDelayMs, retryPendingEmails, sendEmail } from "@/modules/emails/service";

const min = 60_000;
let n = 0;

async function makeLog(opts: { status: "FAILED" | "QUEUED" | "SKIPPED_NOT_CONFIGURED" | "SENT"; attempts: number; updatedAgoMin: number; createdAgoMin?: number }) {
  const log = await db.emailLog.create({
    data: { idempotencyKey: `retry-test:${++n}`, to: "client@example.test", subject: "Test", type: "contact_received", status: opts.status, attempts: opts.attempts, payload: { name: "Client", subject: "Question", ticketNumber: "T-1" } },
  });
  const updated = new Date(Date.now() - opts.updatedAgoMin * min);
  const created = new Date(Date.now() - (opts.createdAgoMin ?? opts.updatedAgoMin) * min);
  await db.$executeRaw`UPDATE "EmailLog" SET "updatedAt" = ${updated}, "createdAt" = ${created} WHERE "id" = ${log.id}`;
  return log;
}

beforeEach(async () => {
  await resetDb();
  deliver.mockReset();
  deliver.mockImplementation(async () => ({ status: "sent", id: `re_${Math.random().toString(36).slice(2)}` }));
});

describe("nouvelles tentatives d'envoi des e-mails (P4)", () => {
  it("délais croissants : 15, 30, 60, 120 min", () => {
    expect([1, 2, 3, 4].map((a) => retryDelayMs(a) / min)).toEqual([15, 30, 60, 120]);
  });

  it("relance un e-mail en échec une fois le délai écoulé, et le marque envoyé", async () => {
    const log = await makeLog({ status: "FAILED", attempts: 1, updatedAgoMin: 20 });
    expect(await retryPendingEmails()).toEqual({ retried: 1, sent: 1, failed: 0 });
    const after = await db.emailLog.findUniqueOrThrow({ where: { id: log.id } });
    expect(after.status).toBe("SENT");
    expect(after.attempts).toBe(2);
    expect(after.resendId).toMatch(/^re_/);
    // La même clé d'idempotence est transmise à Resend : pas de double envoi côté fournisseur.
    expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ idempotencyKey: log.idempotencyKey }));
  });

  it("n'insiste pas avant le délai, ni au-delà de 5 tentatives", async () => {
    await makeLog({ status: "FAILED", attempts: 1, updatedAgoMin: 5 });
    await makeLog({ status: "FAILED", attempts: 3, updatedAgoMin: 45 }); // il faut 60 min
    await makeLog({ status: "FAILED", attempts: 5, updatedAgoMin: 600 });
    expect((await retryPendingEmails()).retried).toBe(0);
    expect(deliver).not.toHaveBeenCalled();
  });

  it("reprend un e-mail resté en file plus de 10 min, pas un e-mail tout juste créé", async () => {
    const stuck = await makeLog({ status: "QUEUED", attempts: 0, updatedAgoMin: 15 });
    await makeLog({ status: "QUEUED", attempts: 0, updatedAgoMin: 2 });
    expect((await retryPendingEmails()).retried).toBe(1);
    expect((await db.emailLog.findUniqueOrThrow({ where: { id: stuck.id } })).status).toBe("SENT");
  });

  it("ne relance ni les e-mails de plus de 48 h, ni les « non configuré », ni les envoyés", async () => {
    await makeLog({ status: "FAILED", attempts: 1, updatedAgoMin: 60, createdAgoMin: 49 * 60 });
    await makeLog({ status: "QUEUED", attempts: 0, updatedAgoMin: 5 * 24 * 60 }); // ancien e-mail bloqué (cas du 30/11 en production)
    await makeLog({ status: "SKIPPED_NOT_CONFIGURED", attempts: 1, updatedAgoMin: 60 });
    await makeLog({ status: "SENT", attempts: 1, updatedAgoMin: 60 });
    expect((await retryPendingEmails()).retried).toBe(0);
  });

  it("un nouvel échec est compté sans interrompre les autres envois", async () => {
    // Traités du plus ancien au plus récent : « a » (créé il y a 90 min) passe en premier et échoue.
    const a = await makeLog({ status: "FAILED", attempts: 1, updatedAgoMin: 20, createdAgoMin: 90 });
    const b = await makeLog({ status: "FAILED", attempts: 2, updatedAgoMin: 40, createdAgoMin: 60 });
    deliver.mockImplementationOnce(async () => ({ status: "error", error: "rate_limit_exceeded: Too many requests" }));
    expect(await retryPendingEmails()).toEqual({ retried: 2, sent: 1, failed: 1 });
    const [ra, rb] = await Promise.all([db.emailLog.findUniqueOrThrow({ where: { id: a.id } }), db.emailLog.findUniqueOrThrow({ where: { id: b.id } })]);
    expect(ra.status).toBe("FAILED");
    expect(ra.attempts).toBe(2);
    expect(ra.error).toContain("rate_limit_exceeded");
    expect(rb.status).toBe("SENT");
  });

  it("parcours complet : premier envoi en échec (panne Resend), puis succès à la tentative suivante", async () => {
    deliver.mockImplementationOnce(async () => ({ status: "error", error: "application_error: Resend indisponible" }));
    await expect(sendEmail({ type: "contact_received", to: "client@example.test", data: { name: "Client", subject: "Question", ticketNumber: "T-2" }, idempotencyKey: "contact:T-2" })).rejects.toThrow();
    const log = await db.emailLog.findUniqueOrThrow({ where: { idempotencyKey: "contact:T-2" } });
    expect(log.status).toBe("FAILED");
    expect(log.attempts).toBe(1);
    // 16 minutes plus tard, la maintenance planifiée reprend l'envoi.
    const r = await retryPendingEmails(new Date(Date.now() + 16 * min));
    expect(r.sent).toBe(1);
    expect((await db.emailLog.findUniqueOrThrow({ where: { id: log.id } })).status).toBe("SENT");
  });
});
