-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OPERATOR', 'VENUE_MANAGER', 'SPACE_PROVIDER', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "PlaceKind" AS ENUM ('HUB', 'PRIVATE_SPACE');

-- CreateEnum
CREATE TYPE "PlaceStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "ContentType" AS ENUM ('PERFORMANCE', 'CLASS', 'EXHIBITION', 'GOODS', 'EXPERIENCE', 'FOOD');

-- CreateEnum
CREATE TYPE "SlotStatus" AS ENUM ('RECRUITING', 'REVIEWING', 'CONFIRMED', 'COMPLETED', 'SETTLED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FeeType" AS ENUM ('FREE', 'FEE', 'SUBSIDY');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('SUBMITTED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "AgreementKind" AS ENUM ('PLACE_RULES', 'DEPOSIT_DAMAGE_TERMS', 'LANDLORD_CONSENT');

-- CreateEnum
CREATE TYPE "AgreementStage" AS ENUM ('APPLY', 'CONFIRM', 'REGISTER');

-- CreateEnum
CREATE TYPE "ReviewDirection" AS ENUM ('OPERATOR_TO_PLACE', 'PLACE_TO_OPERATOR');

-- CreateEnum
CREATE TYPE "SettlementStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "AbuseTarget" AS ENUM ('SLOT', 'PLACE', 'USER', 'REVIEW');

-- CreateEnum
CREATE TYPE "AbuseStatus" AS ENUM ('OPEN', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "SnapshotSource" AS ENUM ('LIVE', 'SAMPLE', 'DEMO');

-- CreateEnum
CREATE TYPE "CollectorJob" AS ENUM ('QUARTERLY', 'REALTIME', 'SCORE', 'SAMPLE_LOAD');

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('RUNNING', 'OK', 'PARTIAL', 'FAILED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "organization" TEXT,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userAgent" TEXT,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperatorProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "contentTypes" "ContentType"[],
    "region" TEXT,
    "portfolioUrl" TEXT,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OperatorProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Place" (
    "id" TEXT NOT NULL,
    "kind" "PlaceKind" NOT NULL DEFAULT 'HUB',
    "status" "PlaceStatus" NOT NULL DEFAULT 'PUBLISHED',
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "ruleNoise" TEXT NOT NULL,
    "ruleClosing" TEXT NOT NULL,
    "ruleCleanliness" TEXT NOT NULL,
    "ruleEtc" TEXT,
    "trdarCd" TEXT,
    "hotspotCd" TEXT,
    "daytimeBusiness" TEXT,
    "landlordConsent" BOOLEAN NOT NULL DEFAULT false,
    "landlordConsentAt" TIMESTAMP(3),
    "depositAmount" INTEGER,
    "damageTermsVersion" TEXT,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Place_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlacePhoto" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlacePhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Slot" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "allowedTypes" "ContentType"[],
    "areaSqm" DOUBLE PRECISION NOT NULL,
    "hasPower" BOOLEAN NOT NULL DEFAULT false,
    "hasWater" BOOLEAN NOT NULL DEFAULT false,
    "feeType" "FeeType" NOT NULL DEFAULT 'FREE',
    "amount" INTEGER NOT NULL DEFAULT 0,
    "applyDeadline" TIMESTAMP(3) NOT NULL,
    "status" "SlotStatus" NOT NULL DEFAULT 'RECRUITING',
    "note" TEXT,
    "cancelReason" TEXT,
    "depositAmount" INTEGER,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "sampleKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Slot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Application" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "operatorId" TEXT NOT NULL,
    "contentType" "ContentType" NOT NULL,
    "title" TEXT NOT NULL,
    "intro" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "portfolioUrl" TEXT,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'SUBMITTED',
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Agreement" (
    "id" TEXT NOT NULL,
    "kind" "AgreementKind" NOT NULL,
    "stage" "AgreementStage" NOT NULL,
    "userId" TEXT NOT NULL,
    "placeId" TEXT,
    "slotId" TEXT,
    "applicationId" TEXT,
    "textSnapshot" TEXT NOT NULL,
    "agreedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Agreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "direction" "ReviewDirection" NOT NULL,
    "authorId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Settlement" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "feeType" "FeeType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" "SettlementStatus" NOT NULL DEFAULT 'PENDING',
    "method" TEXT NOT NULL DEFAULT 'MANUAL',
    "provider" TEXT,
    "providerRef" TEXT,
    "memo" TEXT,
    "settledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbuseReport" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT,
    "targetType" "AbuseTarget" NOT NULL,
    "targetId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "detail" TEXT,
    "status" "AbuseStatus" NOT NULL DEFAULT 'OPEN',
    "handledNote" TEXT,
    "handledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AbuseReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradeArea" (
    "trdarCd" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "typeCd" TEXT NOT NULL,
    "typeName" TEXT NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "guCd" TEXT NOT NULL,
    "guName" TEXT NOT NULL,
    "dongCd" TEXT NOT NULL,
    "dongName" TEXT NOT NULL,
    "areaSqm" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TradeArea_pkey" PRIMARY KEY ("trdarCd")
);

-- CreateTable
CREATE TABLE "TradeAreaFlpop" (
    "trdarCd" TEXT NOT NULL,
    "quarter" TEXT NOT NULL,
    "total" DOUBLE PRECISION NOT NULL,
    "tz0006" DOUBLE PRECISION NOT NULL,
    "tz0611" DOUBLE PRECISION NOT NULL,
    "tz1114" DOUBLE PRECISION NOT NULL,
    "tz1417" DOUBLE PRECISION NOT NULL,
    "tz1721" DOUBLE PRECISION NOT NULL,
    "tz2124" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "TradeAreaFlpop_pkey" PRIMARY KEY ("trdarCd","quarter")
);

-- CreateTable
CREATE TABLE "TradeAreaSales" (
    "trdarCd" TEXT NOT NULL,
    "quarter" TEXT NOT NULL,
    "industryCd" TEXT NOT NULL,
    "industryName" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "count" DOUBLE PRECISION NOT NULL,
    "amt0006" DOUBLE PRECISION NOT NULL,
    "amt0611" DOUBLE PRECISION NOT NULL,
    "amt1114" DOUBLE PRECISION NOT NULL,
    "amt1417" DOUBLE PRECISION NOT NULL,
    "amt1721" DOUBLE PRECISION NOT NULL,
    "amt2124" DOUBLE PRECISION NOT NULL,
    "cnt1721" DOUBLE PRECISION NOT NULL,
    "cnt2124" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "TradeAreaSales_pkey" PRIMARY KEY ("trdarCd","quarter","industryCd")
);

-- CreateTable
CREATE TABLE "TradeAreaStores" (
    "trdarCd" TEXT NOT NULL,
    "quarter" TEXT NOT NULL,
    "industryCd" TEXT NOT NULL,
    "industryName" TEXT NOT NULL,
    "storeCount" DOUBLE PRECISION NOT NULL,
    "totalCount" DOUBLE PRECISION NOT NULL,
    "franchise" DOUBLE PRECISION NOT NULL,
    "openRate" DOUBLE PRECISION NOT NULL,
    "closeRate" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "TradeAreaStores_pkey" PRIMARY KEY ("trdarCd","quarter","industryCd")
);

-- CreateTable
CREATE TABLE "NightScore" (
    "trdarCd" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "quarter" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "baseScore" DOUBLE PRECISION NOT NULL,
    "liveAdj" DOUBLE PRECISION NOT NULL,
    "components" JSONB NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NightScore_pkey" PRIMARY KEY ("trdarCd","category")
);

-- CreateTable
CREATE TABLE "Hotspot" (
    "areaCd" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "coordSource" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Hotspot_pkey" PRIMARY KEY ("areaCd")
);

-- CreateTable
CREATE TABLE "HotspotSnapshot" (
    "id" TEXT NOT NULL,
    "areaCd" TEXT NOT NULL,
    "source" "SnapshotSource" NOT NULL DEFAULT 'LIVE',
    "observedAt" TIMESTAMP(3) NOT NULL,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "congestLevel" TEXT NOT NULL,
    "popMin" INTEGER NOT NULL,
    "popMax" INTEGER NOT NULL,
    "cmrclLevel" TEXT,
    "payCnt" INTEGER,
    "payAmtMin" INTEGER,
    "payAmtMax" INTEGER,
    "cmrclAt" TIMESTAMP(3),
    "temp" DOUBLE PRECISION,
    "sensibleTemp" DOUBLE PRECISION,
    "precipitation" TEXT,
    "precptType" TEXT,
    "pcpMsg" TEXT,
    "skyStatus" TEXT,
    "pm10Index" TEXT,
    "weatherAt" TIMESTAMP(3),

    CONSTRAINT "HotspotSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectorRun" (
    "id" TEXT NOT NULL,
    "job" "CollectorJob" NOT NULL,
    "status" "RunStatus" NOT NULL DEFAULT 'RUNNING',
    "mode" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "okCount" INTEGER NOT NULL DEFAULT 0,
    "failCount" INTEGER NOT NULL DEFAULT 0,
    "message" TEXT,

    CONSTRAINT "CollectorRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataMeta" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DataMeta_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "OperatorProfile_userId_key" ON "OperatorProfile"("userId");

-- CreateIndex
CREATE INDEX "Place_ownerId_idx" ON "Place"("ownerId");

-- CreateIndex
CREATE INDEX "Place_district_idx" ON "Place"("district");

-- CreateIndex
CREATE INDEX "Place_kind_status_idx" ON "Place"("kind", "status");

-- CreateIndex
CREATE INDEX "PlacePhoto_placeId_idx" ON "PlacePhoto"("placeId");

-- CreateIndex
CREATE UNIQUE INDEX "Slot_sampleKey_key" ON "Slot"("sampleKey");

-- CreateIndex
CREATE INDEX "Slot_placeId_idx" ON "Slot"("placeId");

-- CreateIndex
CREATE INDEX "Slot_status_startAt_idx" ON "Slot"("status", "startAt");

-- CreateIndex
CREATE INDEX "Slot_startAt_idx" ON "Slot"("startAt");

-- CreateIndex
CREATE INDEX "Application_operatorId_idx" ON "Application"("operatorId");

-- CreateIndex
CREATE INDEX "Application_slotId_status_idx" ON "Application"("slotId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Application_slotId_operatorId_key" ON "Application"("slotId", "operatorId");

-- CreateIndex
CREATE INDEX "Agreement_slotId_idx" ON "Agreement"("slotId");

-- CreateIndex
CREATE INDEX "Agreement_userId_idx" ON "Agreement"("userId");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "Review_targetId_idx" ON "Review"("targetId");

-- CreateIndex
CREATE UNIQUE INDEX "Review_slotId_direction_key" ON "Review"("slotId", "direction");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_slotId_key" ON "Settlement"("slotId");

-- CreateIndex
CREATE INDEX "AbuseReport_status_createdAt_idx" ON "AbuseReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "TradeArea_guName_idx" ON "TradeArea"("guName");

-- CreateIndex
CREATE INDEX "TradeAreaFlpop_quarter_idx" ON "TradeAreaFlpop"("quarter");

-- CreateIndex
CREATE INDEX "TradeAreaSales_quarter_idx" ON "TradeAreaSales"("quarter");

-- CreateIndex
CREATE INDEX "TradeAreaStores_quarter_idx" ON "TradeAreaStores"("quarter");

-- CreateIndex
CREATE INDEX "NightScore_category_score_idx" ON "NightScore"("category", "score");

-- CreateIndex
CREATE INDEX "HotspotSnapshot_areaCd_observedAt_idx" ON "HotspotSnapshot"("areaCd", "observedAt");

-- CreateIndex
CREATE INDEX "HotspotSnapshot_source_observedAt_idx" ON "HotspotSnapshot"("source", "observedAt");

-- CreateIndex
CREATE UNIQUE INDEX "HotspotSnapshot_areaCd_observedAt_source_key" ON "HotspotSnapshot"("areaCd", "observedAt", "source");

-- CreateIndex
CREATE INDEX "CollectorRun_job_startedAt_idx" ON "CollectorRun"("job", "startedAt");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperatorProfile" ADD CONSTRAINT "OperatorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Place" ADD CONSTRAINT "Place_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlacePhoto" ADD CONSTRAINT "PlacePhoto_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Slot" ADD CONSTRAINT "Slot_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "Slot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "Slot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "Slot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "Slot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseReport" ADD CONSTRAINT "AbuseReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
