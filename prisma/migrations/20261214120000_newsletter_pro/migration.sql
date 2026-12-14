-- Newsletter professionnelle : contenu éditorial des campagnes + suivi par destinataire.
-- Migration additive uniquement (aucune colonne supprimée ni modifiée).
ALTER TABLE "NewsletterCampaign"
  ADD COLUMN "template" TEXT NOT NULL DEFAULT 'nouveautes',
  ADD COLUMN "heroImage" TEXT,
  ADD COLUMN "heroTitle" TEXT,
  ADD COLUMN "heroText" TEXT,
  ADD COLUMN "heroCtaLabel" TEXT,
  ADD COLUMN "productsTitle" TEXT,
  ADD COLUMN "selectionTitle" TEXT,
  ADD COLUMN "selectionProductIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "selectionCategorySlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "promotionIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "couponIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "closingTitle" TEXT,
  ADD COLUMN "closingText" TEXT,
  ADD COLUMN "lastTestAt" TIMESTAMP(3),
  ADD COLUMN "lastTestTo" TEXT;

CREATE TABLE "NewsletterDelivery" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "subscriberId" TEXT,
  "email" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'sent',
  "resendId" TEXT,
  "error" TEXT,
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deliveredAt" TIMESTAMP(3),
  "openedAt" TIMESTAMP(3),
  "clickedAt" TIMESTAMP(3),
  "bouncedAt" TIMESTAMP(3),
  "complainedAt" TIMESTAMP(3),
  "unsubscribedAt" TIMESTAMP(3),
  CONSTRAINT "NewsletterDelivery_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "NewsletterDelivery_resendId_key" ON "NewsletterDelivery"("resendId");
CREATE UNIQUE INDEX "NewsletterDelivery_campaignId_email_key" ON "NewsletterDelivery"("campaignId", "email");
CREATE INDEX "NewsletterDelivery_campaignId_idx" ON "NewsletterDelivery"("campaignId");
ALTER TABLE "NewsletterDelivery" ADD CONSTRAINT "NewsletterDelivery_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "NewsletterCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
