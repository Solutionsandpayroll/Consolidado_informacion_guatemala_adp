import { NextResponse } from "next/server";
import { importAll } from "@/lib/importer";

export async function POST() {
  try {
    const report = await importAll();
    return NextResponse.json({ ok: true, report });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}
