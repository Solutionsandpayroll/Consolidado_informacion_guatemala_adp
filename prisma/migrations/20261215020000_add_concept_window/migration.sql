-- AlterTable
ALTER TABLE "concepts" ADD COLUMN "windowType" TEXT NOT NULL DEFAULT 'none';

-- Ventanas de acumulacion
UPDATE "concepts" SET "windowType" = 'aguinaldo' WHERE "key" = 'AGUINALDO';
UPDATE "concepts" SET "windowType" = 'bono14' WHERE "key" = 'BONO_14';
UPDATE "concepts" SET "windowType" = 'all' WHERE "key" = 'VACACIONES';
