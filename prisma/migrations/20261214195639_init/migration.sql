-- CreateTable
CREATE TABLE "employees" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dpi" TEXT,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periods" (
    "id" SERIAL NOT NULL,
    "month" INTEGER NOT NULL,
    "quincena" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,

    CONSTRAINT "periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concepts" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "concepts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_values" (
    "employeeId" TEXT NOT NULL,
    "periodId" INTEGER NOT NULL,
    "conceptId" INTEGER NOT NULL,
    "amount" DECIMAL(14,4) NOT NULL,

    CONSTRAINT "payroll_values_pkey" PRIMARY KEY ("employeeId","periodId","conceptId")
);

-- CreateIndex
CREATE UNIQUE INDEX "periods_label_key" ON "periods"("label");

-- CreateIndex
CREATE UNIQUE INDEX "periods_fileName_key" ON "periods"("fileName");

-- CreateIndex
CREATE UNIQUE INDEX "periods_month_quincena_key" ON "periods"("month", "quincena");

-- CreateIndex
CREATE UNIQUE INDEX "concepts_key_key" ON "concepts"("key");

-- AddForeignKey
ALTER TABLE "payroll_values" ADD CONSTRAINT "payroll_values_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_values" ADD CONSTRAINT "payroll_values_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payroll_values" ADD CONSTRAINT "payroll_values_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "concepts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
