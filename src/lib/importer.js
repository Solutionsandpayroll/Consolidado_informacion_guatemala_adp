import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";
import { prisma } from "./prisma";
import { CONCEPTS, mapHeader, normalizeHeader } from "./concepts";

const EXCEL_DIR = path.join(process.cwd(), "public", "Documentos Excel");

const MONTHS = [
  { re: /julio|jul\b/i, month: 7, label: "Julio" },
  { re: /aug/i, month: 8, label: "Agosto" },
  { re: /sep/i, month: 9, label: "Septiembre" },
  { re: /oct/i, month: 10, label: "Octubre" },
  { re: /nov/i, month: 11, label: "Noviembre" },
];

function parsePeriod(fileName) {
  const m = MONTHS.find((x) => x.re.test(fileName));
  const q = /2\s*Q/i.test(fileName) ? 2 : /1\s*Q/i.test(fileName) ? 1 : null;
  if (!m || !q) throw new Error(`No se pudo determinar periodo de: ${fileName}`);
  return { month: m.month, quincena: q, label: `${m.label} ${q}Q` };
}

function toNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseWorkbook(filePath) {
  const wb = XLSX.readFile(filePath, { cellDates: false });
  const ws = wb.Sheets["InvoiceDetails"];
  if (!ws) throw new Error("Falta la hoja InvoiceDetails");
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
  const headerRow = rows[2] || [];

  let idCol = null;
  let nameCol = null;
  let dpiCol = null;
  let totalDevengoCol = null;
  const colConcepts = new Map(); // colIndex -> concept key

  for (let c = 0; c < headerRow.length; c++) {
    const n = normalizeHeader(headerRow[c]);
    if (!n) continue;
    if (n === "id empleado" || n === "employee code") {
      idCol = c;
      continue;
    }
    if (n === "nombre empleado" || n === "employee name") {
      nameCol = c;
      continue;
    }
    if (n === "dpi") {
      dpiCol = c;
      continue;
    }
    if (n === "total devengo") {
      totalDevengoCol = c;
      continue;
    }
    const m = mapHeader(headerRow[c]);
    if (m.status === "mapped") colConcepts.set(c, m.key);
    else if (m.status === "unknown") return { error: `Encabezado sin mapear: "${headerRow[c]}"` };
  }

  if (idCol === null) return { error: "No se encontro columna ID EMPLEADO" };

  const dataRows = [];
  const warnings = [];

  for (let r = 3; r < rows.length; r++) {
    const row = rows[r];
    if (!row) continue;
    const rawId = row[idCol];
    const id = rawId === null || rawId === undefined ? "" : String(rawId).trim();
    if (!id || id === "0" || id.toUpperCase() === "TOTAL") continue;

    const name = nameCol !== null && row[nameCol] ? String(row[nameCol]).trim() : "";
    const dpi = dpiCol !== null && row[dpiCol] ? String(row[dpiCol]).trim() : null;

    const values = new Map();
    for (const [c, key] of colConcepts) {
      const num = toNumber(row[c]);
      if (num === null) {
        const raw = row[c];
        if (raw !== null && raw !== undefined && String(raw).trim() !== "") {
          warnings.push(`Fila ${r + 1}: valor no numerico "${raw}" en columna ${c}`);
        }
        continue;
      }
      values.set(key, (values.get(key) ?? 0) + num);
    }

    if (totalDevengoCol !== null) {
      const declared = toNumber(row[totalDevengoCol]);
      // TOTAL DEVENGO de las hojas no incluye la columna de sueldo base (referencia)
      const nominaSum = [...values.entries()].reduce(
        (acc, [key, v]) => {
          if (key === "SUELDO_BASICO") return acc;
          return CONCEPTS.find((cn) => cn.key === key)?.section === "nomina" ? acc + v : acc;
        },
        0
      );
      if (declared !== null && Math.abs(declared - nominaSum) > 0.05) {
        warnings.push(
          `Fila ${r + 1} (${id}): TOTAL DEVENGO declarado ${declared.toFixed(2)} != suma nomina ${nominaSum.toFixed(2)}`
        );
      }
    }

    dataRows.push({ id, name, dpi, values });
  }

  return { dataRows, warnings };
}

export async function importAll() {
  const files = fs
    .readdirSync(EXCEL_DIR)
    .filter((f) => f.endsWith(".xlsx") && !f.startsWith("~$"));

  // 1. Catalogo de conceptos
  for (const c of CONCEPTS) {
    await prisma.concept.upsert({
      where: { key: c.key },
      create: c,
      update: { name: c.name, section: c.section, order: c.order },
    });
  }
  const conceptRows = await prisma.concept.findMany();
  const conceptIdByKey = new Map(conceptRows.map((c) => [c.key, c.id]));

  const report = [];

  for (const fileName of files) {
    const periodInfo = parsePeriod(fileName);
    const parsed = parseWorkbook(path.join(EXCEL_DIR, fileName));
    if (parsed.error) {
      report.push({ file: fileName, error: parsed.error });
      continue;
    }

    const period = await prisma.period.upsert({
      where: { fileName },
      create: { ...periodInfo, fileName },
      update: { ...periodInfo },
    });

    // reimportacion idempotente
    await prisma.payrollValue.deleteMany({ where: { periodId: period.id } });

    // agregar valores duplicados del mismo empleado/concepto dentro del archivo
    const byEmployee = new Map();
    for (const row of parsed.dataRows) {
      if (!byEmployee.has(row.id)) byEmployee.set(row.id, { name: row.name, dpi: row.dpi, values: new Map() });
      const emp = byEmployee.get(row.id);
      if (row.name) emp.name = row.name;
      if (row.dpi) emp.dpi = row.dpi;
      for (const [key, v] of row.values) {
        emp.values.set(key, (emp.values.get(key) ?? 0) + v);
      }
    }

    const payload = [];
    for (const [empId, emp] of byEmployee) {
      await prisma.employee.upsert({
        where: { id: empId },
        create: { id: empId, name: emp.name || empId, dpi: emp.dpi },
        update: { name: emp.name || undefined, dpi: emp.dpi || undefined },
      });
      for (const [key, amount] of emp.values) {
        payload.push({
          employeeId: empId,
          periodId: period.id,
          conceptId: conceptIdByKey.get(key),
          amount,
        });
      }
    }

    if (payload.length) await prisma.payrollValue.createMany({ data: payload });

    report.push({
      file: fileName,
      periodo: period.label,
      empleados: byEmployee.size,
      valores: payload.length,
      warnings: parsed.warnings,
    });
  }

  return report;
}
