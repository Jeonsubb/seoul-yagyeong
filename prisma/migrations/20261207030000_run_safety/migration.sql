-- 운영 안전장치: 우천 계획, 출석(참석 확인·도착·노쇼), 현장 안전 점검 기록, 비상 연락처, 24시간 예보

-- CreateEnum
CREATE TYPE "RainPlan" AS ENUM ('PROCEED', 'POSTPONE', 'CANCEL');

-- AlterEnum
ALTER TYPE "AgreementKind" ADD VALUE 'SAFETY_CHECK';

-- AlterEnum
ALTER TYPE "AgreementStage" ADD VALUE 'ARRIVE';

-- AlterTable
ALTER TABLE "Slot" ADD COLUMN "rainPlan" "RainPlan";

-- AlterTable
ALTER TABLE "Application" ADD COLUMN "reconfirmedAt" TIMESTAMP(3),
ADD COLUMN "arrivedAt" TIMESTAMP(3),
ADD COLUMN "noShowAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Place" ADD COLUMN "emergencyContact" TEXT;

-- AlterTable
ALTER TABLE "HotspotSnapshot" ADD COLUMN "forecast" JSONB;
