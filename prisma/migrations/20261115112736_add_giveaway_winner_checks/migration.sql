-- AlterTable
ALTER TABLE "Giveaway" ADD COLUMN     "winnerCheckCheckedAt" TIMESTAMP(3),
ADD COLUMN     "winnerCheckResult" BOOLEAN,
ADD COLUMN     "winnerCheckSummary" TEXT;
