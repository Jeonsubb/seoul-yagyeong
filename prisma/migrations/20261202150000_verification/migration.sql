-- CreateEnum
CREATE TYPE "VerificationKind" AS ENUM ('PLACE_PERMIT', 'PLACE_KITCHEN', 'OPERATOR_BUSINESS', 'OPERATOR_FOOD');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "Verification" (
    "id" TEXT NOT NULL,
    "subjectKey" TEXT NOT NULL,
    "kind" "VerificationKind" NOT NULL,
    "userId" TEXT NOT NULL,
    "placeId" TEXT,
    "fileName" TEXT,
    "note" TEXT,
    "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Verification_subjectKey_key" ON "Verification"("subjectKey");

-- CreateIndex
CREATE INDEX "Verification_status_idx" ON "Verification"("status");

-- CreateIndex
CREATE INDEX "Verification_placeId_idx" ON "Verification"("placeId");

-- CreateIndex
CREATE INDEX "Verification_userId_idx" ON "Verification"("userId");

