-- AlterTable
ALTER TABLE "Bill" ALTER COLUMN "accountId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "MoneyAccount" ADD COLUMN "isPrimary" BOOLEAN NOT NULL DEFAULT false;
