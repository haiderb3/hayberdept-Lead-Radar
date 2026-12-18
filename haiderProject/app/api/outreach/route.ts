import { NextResponse } from "next/server";
import { configuredEngine, generateWithLlm } from "@/lib/llm";
import { buildPrompt, localDraft } from "@/lib/outreach";
import { scoreSignal } from "@/lib/scoring";
import type { Channel, OutreachResponse, RawSignal, SignalSource, Tone } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

const TONES: Tone[] = ["sharp", "founder", "audit"];
const CHANNELS: Channel[] = ["email", "linkedin", "x"];
const SOURCES: SignalSource[] = ["hackernews", "curated", "simulated"];

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Rebuild a RawSignal from untrusted input (only known fields, capped lengths). */
function sanitize(input: unknown): RawSignal | null {
  if (!input || typeof input !== "object") return null;
  const o = input as Record<string, unknown>;
  const title = str(o.title, 300);
  const createdAt = str(o.createdAt, 40);
  if (!title || Number.isNaN(Date.parse(createdAt))) return null;
  const source = SOURCES.includes(o.source as SignalSource) ? (o.source as SignalSource) : "curated";
  const url = str(o.url, 500);
  return {
    id: str(o.id, 120) || "unknown",
    source,
    sourceLabel: str(o.sourceLabel, 80),
    title,
    text: str(o.text, 1500),
    url: /^https?:\/\//.test(url) ? url : "",
    company: str(o.company, 60) || "your team",
    createdAt,
    points: num(o.points),
    comments: num(o.comments),
  };
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const raw = sanitize(body.signal);
  const tone = TONES.includes(body.tone as Tone) ? (body.tone as Tone) : "sharp";
  const channel = CHANNELS.includes(body.channel as Channel) ? (body.channel as Channel) : "email";
  if (!raw) return NextResponse.json({ error: "Missing or invalid signal" }, { status: 400 });

  // Re-score on the server so the prompt is grounded in trusted feature values.
  const signal = scoreSignal(raw);
  const engine = configuredEngine();
  const preferLocal = body.engine === "local";

  if (engine && !preferLocal) {
    try {
      const text = await generateWithLlm(engine, buildPrompt(signal, tone, channel));
      const m = text.match(/^\s*Subject:\s*(.+)\n+/i);
      const res: OutreachResponse = m
        ? { engine, subject: m[1].trim(), draft: text.slice(m[0].length).trim() }
        : { engine, draft: text };
      return NextResponse.json(res);
    } catch (err) {
      const local = localDraft(signal, tone, channel);
      const res: OutreachResponse = {
        engine: "local",
        ...local,
        note: `${engine} unavailable (${(err as Error).message}); used local template engine.`,
      };
      return NextResponse.json(res);
    }
  }

  const res: OutreachResponse = {
    engine: "local",
    ...localDraft(signal, tone, channel),
    note: engine ? "Local engine selected." : "No LLM key configured; deterministic local template engine used.",
  };
  return NextResponse.json(res);
}
