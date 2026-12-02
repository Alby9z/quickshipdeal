-- AlterTable
ALTER TABLE "SupplierProduct" ADD COLUMN     "freightCents" INTEGER,
ADD COLUMN     "freightCheckedAt" TIMESTAMP(3),
ADD COLUMN     "freightMethod" TEXT;

-- CreateTable
CREATE TABLE "PriceRevision" (
    "id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "markupBps" INTEGER NOT NULL,
    "vatBps" INTEGER NOT NULL,
    "altVatBps" INTEGER,
    "inventory" JSONB,
    "extraCents" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appliedAt" TIMESTAMP(3),
    "appliedById" TEXT,
    "rolledBackAt" TIMESTAMP(3),
    "rolledBackById" TEXT,

    CONSTRAINT "PriceRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceRevisionLine" (
    "id" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "productStatus" TEXT,
    "sku" TEXT,
    "cjProductId" TEXT,
    "cjVariantId" TEXT,
    "stock" INTEGER,
    "availability" TEXT,
    "syncedAt" TIMESTAMP(3),
    "freightMethod" TEXT,
    "freightCheckedAt" TIMESTAMP(3),
    "inheritsPrice" BOOLEAN NOT NULL DEFAULT false,
    "costCents" INTEGER,
    "freightCents" INTEGER,
    "feeCents" INTEGER,
    "fullCostCents" INTEGER,
    "currentPriceCents" INTEGER NOT NULL,
    "currentVariantPriceCents" INTEGER,
    "proposedPriceCents" INTEGER,
    "computedPriceCents" INTEGER,
    "editedAt" TIMESTAMP(3),
    "editedById" TEXT,
    "netMarginCents" INTEGER,
    "currentMarginCents" INTEGER,
    "altProposedPriceCents" INTEGER,
    "altMarginCents" INTEGER,
    "reliability" TEXT NOT NULL,
    "issues" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "selected" BOOLEAN NOT NULL DEFAULT true,
    "appliedAt" TIMESTAMP(3),

    CONSTRAINT "PriceRevisionLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PriceRevisionLine_revisionId_idx" ON "PriceRevisionLine"("revisionId");

-- CreateIndex
CREATE INDEX "PriceRevisionLine_productId_idx" ON "PriceRevisionLine"("productId");

-- AddForeignKey
ALTER TABLE "PriceRevisionLine" ADD CONSTRAINT "PriceRevisionLine_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "PriceRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

