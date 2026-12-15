import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request, { params }) {
  const { id } = await params;
  const employeeId = String(id || "").trim();
  if (!employeeId) {
    return NextResponse.json({ ok: false, error: "Falta el ID" }, { status: 400 });
  }

  const yearParam = new URL(request.url).searchParams.get("year");
  const year = yearParam && /^\d{4}$/.test(yearParam) ? Number(yearParam) : null;

  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: {
      values: {
        include: { concept: true, period: true },
      },
    },
  });

  if (!employee) {
    return NextResponse.json({ ok: false, error: "Empleado no encontrado" }, { status: 404 });
  }

  const allValues = year ? employee.values.filter((v) => v.period.year === year) : employee.values;

  const periods = await prisma.period.findMany({
    where: year ? { year } : {},
    orderBy: [{ year: "asc" }, { month: "asc" }, { quincena: "asc" }],
  });

  const conceptMap = new Map();
  for (const v of allValues) {
    if (!conceptMap.has(v.concept.key)) {
      conceptMap.set(v.concept.key, {
        key: v.concept.key,
        name: v.concept.name,
        section: v.concept.section,
        order: v.concept.order,
        total: 0,
        byPeriod: {},
      });
    }
    const c = conceptMap.get(v.concept.key);
    const amount = Number(v.amount);
    c.total += amount;
    c.byPeriod[v.period.label] = (c.byPeriod[v.period.label] ?? 0) + amount;
  }

  const concepts = [...conceptMap.values()].sort((a, b) => a.order - b.order);

  return NextResponse.json({
    ok: true,
    employee: { id: employee.id, name: employee.name, dpi: employee.dpi },
    periods: periods.map((p) => p.label),
    concepts,
  });
}
