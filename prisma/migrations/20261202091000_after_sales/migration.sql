-- Après-vente : type de demande, statut « en cours d'examen », historique et commentaires.
ALTER TYPE "ReturnStatus" ADD VALUE IF NOT EXISTS 'IN_REVIEW' AFTER 'REQUESTED';

CREATE TYPE "ReturnType" AS ENUM ('WITHDRAWAL', 'DAMAGED', 'DEFECTIVE', 'NOT_AS_DESCRIBED', 'WRONG_ITEM', 'NOT_RECEIVED', 'DELIVERY_REFUSED', 'CANCELLATION', 'OTHER');

ALTER TABLE "ReturnRequest" ADD COLUMN "type" "ReturnType" NOT NULL DEFAULT 'OTHER',
ADD COLUMN "closedAt" TIMESTAMP(3);
-- Demandes existantes : la rétractation est déduite de l'indicateur déjà présent.
UPDATE "ReturnRequest" SET "type" = 'WITHDRAWAL' WHERE "isWithdrawal" = true;

CREATE TABLE "ReturnEvent" (
    "id" TEXT NOT NULL,
    "returnRequestId" TEXT NOT NULL,
    "authorId" TEXT,
    "fromStaff" BOOLEAN NOT NULL DEFAULT false,
    "fromStatus" "ReturnStatus",
    "toStatus" "ReturnStatus",
    "message" TEXT,
    "isInternal" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReturnEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ReturnEvent_returnRequestId_createdAt_idx" ON "ReturnEvent"("returnRequestId", "createdAt");
ALTER TABLE "ReturnEvent" ADD CONSTRAINT "ReturnEvent_returnRequestId_fkey" FOREIGN KEY ("returnRequestId") REFERENCES "ReturnRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReturnEvent" ADD CONSTRAINT "ReturnEvent_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
