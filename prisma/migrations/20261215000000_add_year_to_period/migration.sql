-- AlterTable: agregar year con default temporal para las 10 filas existentes
ALTER TABLE "periods" ADD COLUMN "year" INTEGER NOT NULL DEFAULT 2026;

-- DataMigration: el label pasa a incluir el anio
UPDATE "periods" SET "label" = "label" || ' 2026';

-- AlterTable: quitar el default temporal
ALTER TABLE "periods" ALTER COLUMN "year" DROP DEFAULT;

-- DropIndex
DROP INDEX "periods_month_quincena_key";

-- CreateIndex
CREATE UNIQUE INDEX "periods_year_month_quincena_key" ON "periods"("year", "month", "quincena");
