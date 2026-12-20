-- Corbeille du journal d'audit : colonnes ajoutées, aucune donnée modifiée.
ALTER TABLE "AuditLog" ADD COLUMN "deletedAt" TIMESTAMP(3);
ALTER TABLE "AuditLog" ADD COLUMN "deletedById" TEXT;
CREATE INDEX "AuditLog_deletedAt_idx" ON "AuditLog"("deletedAt");
