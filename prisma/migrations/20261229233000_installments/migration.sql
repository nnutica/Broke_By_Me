-- AlterTable
ALTER TABLE "Bill" ADD COLUMN "installments" INTEGER,
ADD COLUMN "installmentsPaid" INTEGER NOT NULL DEFAULT 0;
