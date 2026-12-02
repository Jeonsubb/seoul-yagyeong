-- CreateEnum
CREATE TYPE "AgeBand" AS ENUM ('A10', 'A20', 'A30', 'A40', 'A50');

-- AlterEnum
ALTER TYPE "FeeType" ADD VALUE 'REVENUE_SHARE';

-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "targetAges" "AgeBand"[] DEFAULT ARRAY[]::"AgeBand"[];

-- AlterTable
ALTER TABLE "Place" ADD COLUMN     "kitchenNote" TEXT,
ADD COLUMN     "kitchenReady" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Settlement" ADD COLUMN     "placeShareAmount" INTEGER,
ADD COLUMN     "placeSharePct" INTEGER,
ADD COLUMN     "platformFeeAmount" INTEGER,
ADD COLUMN     "platformFeePct" INTEGER,
ADD COLUMN     "salesAmount" INTEGER,
ADD COLUMN     "salesReportedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Slot" ADD COLUMN     "sharePct" INTEGER;

