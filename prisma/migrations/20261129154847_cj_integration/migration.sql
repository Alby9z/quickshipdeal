-- AlterTable
ALTER TABLE "SupplierProduct" ADD COLUMN     "externalProductId" TEXT;

-- CreateTable
CREATE TABLE "SupplierCategoryMap" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "parentExternalId" TEXT,
    "path" TEXT NOT NULL,
    "categoryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplierCategoryMap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationToken" (
    "provider" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "accessTokenExpiresAt" TIMESTAMP(3) NOT NULL,
    "refreshToken" TEXT,
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "accountId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationToken_pkey" PRIMARY KEY ("provider")
);

-- CreateIndex
CREATE INDEX "SupplierCategoryMap_supplierId_parentExternalId_idx" ON "SupplierCategoryMap"("supplierId", "parentExternalId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierCategoryMap_supplierId_externalId_key" ON "SupplierCategoryMap"("supplierId", "externalId");

-- CreateIndex
CREATE INDEX "SupplierProduct_supplierId_externalProductId_idx" ON "SupplierProduct"("supplierId", "externalProductId");

-- AddForeignKey
ALTER TABLE "SupplierCategoryMap" ADD CONSTRAINT "SupplierCategoryMap_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierCategoryMap" ADD CONSTRAINT "SupplierCategoryMap_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
