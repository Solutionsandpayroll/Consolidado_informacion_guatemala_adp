import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  readWorkbookFromBuffer,
  parseWorkbook,
  detectPeriod,
  periodLabel,
} from "@/lib/importer";

export const maxDuration = 60;

async function getFile(request) {
  const formData = await request.formData();
  const file = formData.get("file");
  if (!file || typeof file === "string") return { error: "No se recibio ningun archivo" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { error: "Solo se aceptan archivos .xlsx" };
  }
  if (file.size > 20 * 1024 * 1024) {
    return { error: "El archivo supera el limite de 20 MB" };
  }
  return { file };
}

export async function POST(request) {
  try {
    const { file, error } = await getFile(request);
    if (error) return NextResponse.json({ ok: false, error }, { status: 400 });

    const buffer = Buffer.from(await file.arrayBuffer());
    const wb = readWorkbookFromBuffer(buffer);
    const parsed = await parseWorkbook(wb);
    const detected = detectPeriod(file.name);
    const concepts = await prisma.concept.findMany({ orderBy: { order: "asc" } });

    let existing = null;
    if (detected.year && detected.month && detected.quincena) {
      const period = await prisma.period.findUnique({
        where: {
          year_month_quincena: {
            year: detected.year,
            month: detected.month,
            quincena: detected.quincena,
          },
        },
        include: { _count: { select: { values: true } } },
      });
      if (period) {
        const employees = await prisma.payrollValue.groupBy({
          by: ["employeeId"],
          where: { periodId: period.id },
        });
        existing = {
          label: period.label,
          fileName: period.fileName,
          empleados: employees.length,
          valores: period._count.values,
        };
      }
    }

    return NextResponse.json({
      ok: true,
      fileName: file.name,
      detected,
      suggestedLabel:
        detected.year && detected.month && detected.quincena
          ? periodLabel(detected.year, detected.month, detected.quincena)
          : null,
      preview: {
        empleados: new Set(parsed.dataRows.map((r) => r.id)).size,
        filas: parsed.dataRows.length,
      },
      unknown: parsed.unknown,
      concepts: concepts.map((c) => ({ key: c.key, name: c.name, section: c.section })),
      warningsCount: parsed.warnings.length,
      warningsSample: parsed.warnings.slice(0, 5),
      existing,
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 400 });
  }
}
