-- AlterTable
ALTER TABLE "Bill" ADD COLUMN "autoRate" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ExchangeRate" (
    "currency" TEXT NOT NULL,
    "thb" DECIMAL(18,8) NOT NULL,
    "asOf" DATE NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExchangeRate_pkey" PRIMARY KEY ("currency")
);
