-- CreateEnum
CREATE TYPE "OutsideSource" AS ENUM ('CULTURE_EVENT', 'NIGHT_VIEW');

-- AlterEnum
ALTER TYPE "CollectorJob" ADD VALUE 'OUTSIDE';

-- CreateTable
CREATE TABLE "OutsideSpot" (
    "id" TEXT NOT NULL,
    "source" "OutsideSource" NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "placeName" TEXT NOT NULL,
    "address" TEXT,
    "district" TEXT,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "startDate" TEXT,
    "endDate" TEXT,
    "timeText" TEXT NOT NULL,
    "nightOk" BOOLEAN NOT NULL,
    "isFree" BOOLEAN,
    "feeText" TEXT,
    "url" TEXT,
    "imageUrl" TEXT,
    "description" TEXT,
    "transit" TEXT,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "fetchedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutsideSpot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OutsideSpot_source_endDate_idx" ON "OutsideSpot"("source", "endDate");

-- CreateIndex
CREATE UNIQUE INDEX "OutsideSpot_source_sourceKey_key" ON "OutsideSpot"("source", "sourceKey");

