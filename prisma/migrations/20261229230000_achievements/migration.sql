-- AlterTable
ALTER TABLE "PayCycle" ADD COLUMN "brokeOn" DATE;

-- CreateTable
CREATE TABLE "EarnedBadge" (
    "userId" TEXT NOT NULL,
    "badge" TEXT NOT NULL,
    "earnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "EarnedBadge_pkey" PRIMARY KEY ("userId","badge")
);

-- AddForeignKey
ALTER TABLE "EarnedBadge" ADD CONSTRAINT "EarnedBadge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
