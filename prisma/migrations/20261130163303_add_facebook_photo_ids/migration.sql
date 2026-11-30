-- AlterTable
ALTER TABLE "Giveaway" ADD COLUMN     "facebookPhotoIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "GiveawayImport" ADD COLUMN     "facebookPhotoIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
