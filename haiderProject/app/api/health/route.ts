import { NextResponse } from "next/server";
import { configuredEngine } from "@/lib/llm";

export const dynamic = "force-dynamic";

/** Reports which optional engine is configured. Never returns key values. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    llm: configuredEngine() ?? "local",
    time: new Date().toISOString(),
  });
}
