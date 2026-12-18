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

  // ventana actual anclada al ultimo periodo importado (no a la fecha de hoy),
  // para que refleje el loop en el que estan los datos reales
  const latest = await prisma.period.findFirst({
    orderBy: [{ year: "desc" }, { month: "desc" }, { quincena: "desc" }],
  });

  function windowInfo(type) {
    if (!latest) return null;
    const curYear = latest.year;
    const curMonth = latest.month;
    if (type === "aguinaldo") {
      // ventana: Dic N-1 .. Nov N
      const endYear = curMonth >= 12 ? curYear + 1 : curYear;
      return {
        label: `Ventana: Dic ${endYear - 1} – Nov ${endYear}`,
        inWindow: (p) => {
          const k = p.year * 12 + p.month;
          return k >= (endYear - 1) * 12 + 12 && k <= endYear * 12 + 11;
        },
      };
    }
    if (type === "bono14") {
      // ventana: Jul N .. Jun N+1
      const startY = curMonth >= 7 ? curYear : curYear - 1;
      return {
        label: `Ventana: Jul ${startY} – Jun ${startY + 1}`,
        inWindow: (p) => {
          const k = p.year * 12 + p.month;
          return k >= startY * 12 + 7 && k <= (startY + 1) * 12 + 6;
        },
      };
    }
    return null;
  }

  const conceptMap = new Map();
  for (const v of allValues) {
    if (!conceptMap.has(v.concept.key)) {
      conceptMap.set(v.concept.key, {
        key: v.concept.key,
        name: v.concept.name,
        section: v.concept.section,
        order: v.concept.order,
        windowType: v.concept.windowType || "none",
        windowLabel: null,
        total: 0,
        byPeriod: {},
      });
    }
    const c = conceptMap.get(v.concept.key);
    const amount = Number(v.amount);
    c.total += amount;
    c.byPeriod[v.period.label] = (c.byPeriod[v.period.label] ?? 0) + amount;
  }

  const concepts = [...conceptMap.values()]
    .map((c) => {
      const win = windowInfo(c.windowType);
      if (win) {
        const allowed = periods.filter((p) => win.inWindow(p)).map((p) => p.label);
        const filtered = {};
        let total = 0;
        for (const label of allowed) {
          if (c.byPeriod[label] !== undefined) {
            filtered[label] = c.byPeriod[label];
            total += c.byPeriod[label];
          }
        }
        return {
          ...c,
          windowLabel: win.label,
          total,
          byPeriod: filtered,
          conceptPeriods: allowed,
        };
      }
      return { ...c, conceptPeriods: periods.map((p) => p.label) };
    })
    .sort((a, b) => a.order - b.order);

  return NextResponse.json({
    ok: true,
    employee: { id: employee.id, name: employee.name, dpi: employee.dpi },
    periods: periods.map((p) => p.label),
    concepts,
  });
}
