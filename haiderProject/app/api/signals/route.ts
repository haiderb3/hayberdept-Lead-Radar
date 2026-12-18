import { NextResponse } from "next/server";
import { curatedLeads } from "@/lib/fallback-leads";
import { scoreAll } from "@/lib/scoring";
import { fetchHiring, fetchHN, hnQueries } from "@/lib/sources/hackernews";
import type { FeedMode, RawSignal, SignalsResponse } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 15; // seconds; every upstream call has its own 4.5s timeout

const MIN_LIVE_SIGNALS = 6;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceFallback = searchParams.get("mode") === "fallback";
  const now = Date.now();

  const sources: SignalsResponse["sources"] = [];
  let live: RawSignal[] = [];

  if (!forceFallback) {
    const queries = hnQueries();
    const jobs: { label: string; run: () => Promise<RawSignal[]> }[] = [
      ...queries.map((q) => ({ label: q.label, run: () => fetchHN(q) })),
      { label: "HN · Who is hiring (design/frontend)", run: () => fetchHiring() },
    ];
    const settled = await Promise.allSettled(jobs.map((j) => j.run()));
    settled.forEach((r, i) => {
      if (r.status === "fulfilled") {
        sources.push({ label: jobs[i].label, ok: true, count: r.value.length });
        live.push(...r.value);
      } else {
        sources.push({ label: jobs[i].label, ok: false, count: 0, error: String((r.reason as Error)?.message ?? r.reason) });
      }
    });
    // De-duplicate across sensors.
    const seen = new Set<string>();
    live = live.filter((s) => !seen.has(s.id) && seen.add(s.id));
  }

  let mode: FeedMode;
  let raws: RawSignal[];
  if (live.length >= MIN_LIVE_SIGNALS) {
    mode = sources.every((s) => s.ok) ? "live" : "partial";
    raws = live;
  } else if (live.length > 0) {
    mode = "partial";
    raws = [...live, ...curatedLeads(now)];
    sources.push({ label: "Curated sample (fictional)", ok: true, count: curatedLeads(now).length });
  } else {
    mode = "fallback";
    raws = curatedLeads(now);
    sources.push({ label: "Curated sample (fictional)", ok: true, count: raws.length });
  }

  const body: SignalsResponse = {
    mode,
    fetchedAt: new Date(now).toISOString(),
    signals: scoreAll(raws, now).slice(0, 60),
    sources,
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
