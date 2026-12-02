-- CreateEnum
CREATE TYPE "VisitReason" AS ENUM ('FOR_CONTENT', 'ALREADY_HERE');

-- CreateEnum
CREATE TYPE "NextAction" AS ENUM ('DINING', 'CAFE', 'SHOPPING', 'OTHER_CONTENT', 'HOME');

-- CreateEnum
CREATE TYPE "MerchantReaction" AS ENUM ('HELPED', 'NEUTRAL', 'HURT');

-- AlterTable
ALTER TABLE "Slot" ADD COLUMN     "checkinCode" TEXT;

-- CreateTable
CREATE TABLE "Checkin" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "deviceHash" TEXT NOT NULL,
    "reason" "VisitReason",
    "nextAction" "NextAction",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Checkin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SlotOutcome" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "headcount" INTEGER,
    "merchantReaction" "MerchantReaction",
    "complaintCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SlotOutcome_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Checkin_slotId_idx" ON "Checkin"("slotId");

-- CreateIndex
CREATE UNIQUE INDEX "Checkin_slotId_deviceHash_key" ON "Checkin"("slotId", "deviceHash");

-- CreateIndex
CREATE UNIQUE INDEX "SlotOutcome_slotId_key" ON "SlotOutcome"("slotId");

-- CreateIndex
CREATE UNIQUE INDEX "Slot_checkinCode_key" ON "Slot"("checkinCode");

-- AddForeignKey
ALTER TABLE "Checkin" ADD CONSTRAINT "Checkin_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "Slot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SlotOutcome" ADD CONSTRAINT "SlotOutcome_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "Slot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

