import { NextResponse } from "next/server";
import { readWorkbookFromBuffer, importPeriod } from "@/lib/importer";

export const maxDuration = 120;

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const year = Number(formData.get("year"));
    const month = Number(formData.get("month"));
    const quincena = Number(formData.get("quincena"));

    if (!file || typeof file === "string") {
      return NextResponse.json({ ok: false, error: "No se recibio ningun archivo" }, { status: 400 });
    }
    if (
      !Number.isInteger(year) || year < 2000 || year > 2100 ||
      !Number.isInteger(month) || month < 1 || month > 12 ||
      !Number.isInteger(quincena) || (quincena !== 1 && quincena !== 2)
    ) {
      return NextResponse.json(
        { ok: false, error: "Periodo invalido (ano, mes 1-12, quincena 1 o 2)" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const wb = readWorkbookFromBuffer(buffer);

    let decisions = [];
    const rawDecisions = formData.get("decisions");
    if (rawDecisions && typeof rawDecisions === "string") {
      try {
        decisions = JSON.parse(rawDecisions);
        if (!Array.isArray(decisions)) decisions = [];
      } catch {
        return NextResponse.json(
          { ok: false, error: "Formato invalido en las decisiones de encabezados" },
          { status: 400 }
        );
      }
    }

    const result = await importPeriod(wb, {
      year,
      month,
      quincena,
      fileName: file.name,
      decisions,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 400 });
  }
}
