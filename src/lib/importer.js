import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";
import { prisma } from "./prisma";
import { CONCEPTS, mapHeader, normalizeHeader } from "./concepts";

const EXCEL_DIR = path.join(process.cwd(), "public", "Documentos Excel");

export const MONTHS = [
  { name: "Enero", month: 1 },
  { name: "Febrero", month: 2 },
  { name: "Marzo", month: 3 },
  { name: "Abril", month: 4 },
  { name: "Mayo", month: 5 },
  { name: "Junio", month: 6 },
  { name: "Julio", month: 7 },
  { name: "Agosto", month: 8 },
  { name: "Septiembre", month: 9 },
  { name: "Octubre", month: 10 },
  { name: "Noviembre", month: 11 },
  { name: "Diciembre", month: 12 },
];

const MONTH_PATTERNS = [
  { re: /julio|jul\b/i, month: 7 },
  { re: /agosto|aug/i, month: 8 },
  { re: /septiembre|sept|sep\b/i, month: 9 },
  { re: /octubre|oct/i, month: 10 },
  { re: /noviembre|nov/i, month: 11 },
  { re: /diciembre|dic/i, month: 12 },
  { re: /enero|ene\b/i, month: 1 },
  { re: /febrero|feb/i, month: 2 },
  { re: /marzo|mar\b/i, month: 3 },
  { re: /abril|abr\b/i, month: 4 },
  { re: /mayo|may\b/i, month: 5 },
  { re: /junio|jun\b/i, month: 6 },
];

export function detectPeriod(fileName) {
  const yearMatch = fileName.match(/20\d{2}/);
  const m = MONTH_PATTERNS.find((x) => x.re.test(fileName));
  const q = /2\s*Q/i.test(fileName) ? 2 : /1\s*Q/i.test(fileName) ? 1 : null;
  return {
    year: yearMatch ? Number(yearMatch[0]) : null,
    month: m ? m.month : null,
    quincena: q,
  };
}

export const periodLabel = (year, month, quincena) =>
  `${MONTHS[month - 1].name} ${quincena}Q ${year}`;

function toNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function readWorkbookFromBuffer(buffer) {
  return XLSX.read(buffer, { type: "buffer", cellDates: false });
}

function slugKey(name) {
  return (
    "CUSTOM_" +
    normalizeHeader(name)
      .normalize("NFD")
      .replace(/[^\w\s-]/g, "")
      .toUpperCase()
      .replace(/[\s-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 50)
  );
}

async function buildResolver(overrideMap) {
  const mappings = await prisma.headerMapping.findMany();
  const dbMap = new Map(mappings.map((m) => [m.headerKey, m.conceptKey]));
  return (rawHeader) => {
    const n = normalizeHeader(rawHeader);
    if (!n) return { status: "empty" };
    if (overrideMap && overrideMap.has(n)) return { status: "mapped", key: overrideMap.get(n) };
    if (dbMap.has(n)) return { status: "mapped", key: dbMap.get(n) };
    return mapHeader(rawHeader);
  };
}

export async function parseWorkbook(wb, overrideMap) {
  const resolve = await buildResolver(overrideMap);
  const ws = wb.Sheets["InvoiceDetails"];
  if (!ws) throw new Error("El archivo no tiene la hoja 'InvoiceDetails'");
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
  const headerRow = rows[2] || [];

  let idCol = null;
  let nameCol = null;
  let dpiCol = null;
  let totalDevengoCol = null;
  const colConcepts = new Map();
  const unknown = [];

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
    const m = resolve(headerRow[c]);
    if (m.status === "mapped") colConcepts.set(c, m.key);
    else if (m.status === "unknown")
      unknown.push({ header: String(headerRow[c]).replace(/\s+/g, " ").trim(), normalized: n });
  }

  if (idCol === null) throw new Error("No se encontro la columna ID EMPLEADO en la fila 3");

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

  return { dataRows, warnings, unknown };
}

function aggregateByEmployee(dataRows) {
  const byEmployee = new Map();
  for (const row of dataRows) {
    if (!byEmployee.has(row.id)) {
      byEmployee.set(row.id, { name: row.name, dpi: row.dpi, values: new Map() });
    }
    const emp = byEmployee.get(row.id);
    if (row.name) emp.name = row.name;
    if (row.dpi) emp.dpi = row.dpi;
    for (const [key, v] of row.values) {
      emp.values.set(key, (emp.values.get(key) ?? 0) + v);
    }
  }
  return byEmployee;
}

export async function importPeriod(wb, { year, month, quincena, fileName, decisions = [] }) {
  // 1. Aplicar decisiones del usuario sobre encabezados desconocidos
  const overrideMap = new Map();
  for (const d of decisions) {
    if (d.action === "map" && d.conceptKey) {
      overrideMap.set(d.header, d.conceptKey);
      if (d.persist) {
        await prisma.headerMapping.upsert({
          where: { headerKey: d.header },
          create: { headerKey: d.header, conceptKey: d.conceptKey },
          update: { conceptKey: d.conceptKey },
        });
      }
    } else if (d.action === "new" && d.newConceptName) {
      const key = d.newConceptKey || slugKey(d.newConceptName);
      const maxOrder = await prisma.concept.aggregate({ _max: { order: true } });
      await prisma.concept.upsert({
        where: { key },
        create: {
          key,
          name: d.newConceptName.trim(),
          section: d.newConceptSection || "otros",
          order: (maxOrder._max.order ?? 0) + 1,
        },
        update: { name: d.newConceptName.trim(), section: d.newConceptSection || "otros" },
      });
      overrideMap.set(d.header, key);
      if (d.persist) {
        await prisma.headerMapping.upsert({
          where: { headerKey: d.header },
          create: { headerKey: d.header, conceptKey: key },
          update: { conceptKey: key },
        });
      }
    }
    // action === "ignore": no se guarda nada para esa columna
  }

  // 2. Parsear con resolutor (override + mapeos de BD + estaticos)
  const parsed = await parseWorkbook(wb, overrideMap);
  const label = periodLabel(year, month, quincena);
  const byEmployee = aggregateByEmployee(parsed.dataRows);

  const conceptRows = await prisma.concept.findMany();
  const conceptIdByKey = new Map(conceptRows.map((c) => [c.key, c.id]));

  const payload = [];
  for (const [empId, emp] of byEmployee) {
    for (const [key, amount] of emp.values) {
      payload.push({ employeeId: empId, conceptKey: key, amount });
    }
  }

  let replacedEmployees = 0;

  // empleados fuera de la transaccion (idempotente y acorta la ventana transaccional)
  for (const [empId, emp] of byEmployee) {
    await prisma.employee.upsert({
      where: { id: empId },
      create: { id: empId, name: emp.name || empId, dpi: emp.dpi },
      update: { name: emp.name || undefined, dpi: emp.dpi || undefined },
    });
  }

  await prisma.$transaction(
    async (tx) => {
      const existing = await tx.period.findUnique({
        where: { year_month_quincena: { year, month, quincena } },
      });
      const period = existing
        ? await tx.period.update({
            where: { id: existing.id },
            data: { label, fileName },
          })
        : await tx.period.create({ data: { year, month, quincena, label, fileName } });

      if (existing) {
        const prev = await tx.payrollValue.groupBy({
          by: ["employeeId"],
          where: { periodId: existing.id },
        });
        replacedEmployees = prev.length;
        await tx.payrollValue.deleteMany({ where: { periodId: period.id } });
      }

      if (payload.length) {
        await tx.payrollValue.createMany({
          data: payload.map((p) => ({
            employeeId: p.employeeId,
            periodId: period.id,
            conceptId: conceptIdByKey.get(p.conceptKey),
            amount: p.amount,
          })),
        });
      }
    },
    { timeout: 120000, maxWait: 10000 }
  );

  return {
    label,
    fileName,
    empleados: byEmployee.size,
    valores: payload.length,
    reemplazo: existingLabelInfo(replacedEmployees),
    unknown: parsed.unknown,
    warnings: parsed.warnings,
  };
}

function existingLabelInfo(count) {
  return count > 0
    ? { reemplazado: true, empleadosPrevios: count }
    : { reemplazado: false, empleadosPrevios: 0 };
}

export async function importAll() {
  const files = fs
    .readdirSync(EXCEL_DIR)
    .filter((f) => f.endsWith(".xlsx") && !f.startsWith("~$"));

  for (const c of CONCEPTS) {
    await prisma.concept.upsert({
      where: { key: c.key },
      create: c,
      update: { name: c.name, section: c.section, order: c.order, windowType: c.windowType ?? "none" },
    });
  }

  const report = [];

  for (const fileName of files) {
    const detected = detectPeriod(fileName);
    if (!detected.month || !detected.quincena) {
      report.push({ file: fileName, error: "No se pudo detectar mes/quincena del nombre" });
      continue;
    }
    const year = detected.year ?? 2026;
    try {
      const wb = XLSX.readFile(path.join(EXCEL_DIR, fileName));
      const result = await importPeriod(wb, {
        year,
        month: detected.month,
        quincena: detected.quincena,
        fileName,
      });
      report.push({ file: fileName, ...result });
    } catch (err) {
      report.push({ file: fileName, error: String(err?.message || err) });
    }
  }

  return report;
}
