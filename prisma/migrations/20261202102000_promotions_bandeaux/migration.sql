-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "saleReferenceCents" INTEGER;

-- AlterTable
ALTER TABLE "Promotion" ADD COLUMN     "badgeLabel" TEXT,
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PromotionProduct" ADD COLUMN     "referencePriceCents" INTEGER,
ADD COLUMN     "variantIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "variantReferences" JSONB;

-- CreateTable
CREATE TABLE "AnnouncementBanner" (
    "id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "linkUrl" TEXT,
    "linkLabel" TEXT,
    "productId" TEXT,
    "categoryId" TEXT,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnnouncementBanner_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AnnouncementBanner_isActive_position_idx" ON "AnnouncementBanner"("isActive", "position");

