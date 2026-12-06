-- 서울 생활인구(행정동별, 야간 시간대)

-- AlterEnum
ALTER TYPE "CollectorJob" ADD VALUE 'LIVING_POP';

-- CreateTable
CREATE TABLE "LivingPop" (
    "id" TEXT NOT NULL,
    "dongCd" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "hour" INTEGER NOT NULL,
    "pop" DOUBLE PRECISION NOT NULL,
    "pop2030" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "LivingPop_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LivingPop_dongCd_date_hour_key" ON "LivingPop"("dongCd", "date", "hour");

-- CreateIndex
CREATE INDEX "LivingPop_dongCd_date_idx" ON "LivingPop"("dongCd", "date");

-- CreateIndex
CREATE INDEX "LivingPop_date_idx" ON "LivingPop"("date");
