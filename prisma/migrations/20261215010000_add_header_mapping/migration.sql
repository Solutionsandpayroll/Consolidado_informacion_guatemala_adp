-- CreateTable
CREATE TABLE "header_mappings" (
    "id" SERIAL NOT NULL,
    "header_key" TEXT NOT NULL,
    "concept_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "header_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "header_mappings_header_key_key" ON "header_mappings"("header_key");
