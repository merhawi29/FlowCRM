-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'PROSPECT', 'ARCHIVED');

-- AlterTable
ALTER TABLE "companies"
ADD COLUMN "address" TEXT,
ADD COLUMN "description" TEXT,
ADD COLUMN "status" "CompanyStatus" NOT NULL DEFAULT 'ACTIVE';

-- CreateIndex
CREATE INDEX "companies_organizationId_industry_idx" ON "companies"("organizationId", "industry");

-- CreateIndex
CREATE INDEX "companies_organizationId_status_idx" ON "companies"("organizationId", "status");
