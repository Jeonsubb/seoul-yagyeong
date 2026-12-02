-- CreateEnum
CREATE TYPE "PlaceCategory" AS ENUM ('NIGHT_MARKET', 'SHOPPING_STREET', 'PUBLIC_SPACE', 'CLOSED_SHOP');

-- AlterEnum
ALTER TYPE "ContentType" ADD VALUE 'TOUR';

-- AlterTable
ALTER TABLE "Place" ADD COLUMN     "category" "PlaceCategory" NOT NULL DEFAULT 'SHOPPING_STREET',
ADD COLUMN     "permitBasis" TEXT;

