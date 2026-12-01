import { db } from "@/lib/db";
import { audit } from "@/modules/audit/service";
import { sendEmail } from "@/modules/emails/service";
import type { SecurityEventType } from "@/modules/emails/templates";

/**
 * Événement de sécurité d'un compte (2FA activée/désactivée/réinitialisée…) :
 * trace dans le journal d'audit + e-mail d'alerte au titulaire du compte.
 */
export async function recordSecurityEvent(userId: string, event: SecurityEventType, actorId?: string | null) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, deletedAt: true } });
  if (!user || user.deletedAt) return;
  await audit({ actorId: actorId ?? userId, action: `security.${event}`, entityType: "user", entityId: userId });
  const at = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date());
  await sendEmail({
    type: "security_alert",
    to: user.email,
    data: { name: user.name, event, at },
    idempotencyKey: `security_alert:${userId}:${event}:${Date.now()}`,
  });
}

/** Réinitialisation de la 2FA par le support (perte du téléphone ET des codes de secours), après vérification d'identité. */
export async function resetTwoFactorByAdmin(userId: string, actorId: string) {
  await db.$transaction([
    db.twoFactor.deleteMany({ where: { userId } }),
    db.user.update({ where: { id: userId }, data: { twoFactorEnabled: false } }),
    // Toutes les sessions sont révoquées : le titulaire doit se reconnecter.
    db.session.deleteMany({ where: { userId } }),
  ]);
  await recordSecurityEvent(userId, "2fa_reset_by_admin", actorId);
}
