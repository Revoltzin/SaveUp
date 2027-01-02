-- AlterTable
ALTER TABLE "User" ADD COLUMN     "summaryCheckedAt" TIMESTAMP(3),
ADD COLUMN     "weeklySummary" BOOLEAN NOT NULL DEFAULT false;
