"use client";

import type { FeedMode, SignalType, Tier } from "@/lib/types";

export const TYPE_META: Record<SignalType, { label: string; color: string }> = {
  launch: { label: "Launch", color: "var(--type-launch)" },
  funding: { label: "Funding", color: "var(--type-funding)" },
  hiring: { label: "Hiring", color: "var(--type-hiring)" },
  rebrand: { label: "Rebrand", color: "var(--type-rebrand)" },
  growth: { label: "Growth", color: "var(--type-growth)" },
};

export const SIGNAL_TYPES = Object.keys(TYPE_META) as SignalType[];

/** Signal-type pill: colored dot carries identity, text carries the label. */
export function TypePill({ type }: { type: SignalType }) {
  const m = TYPE_META[type];
  return (
    <span className="chip bg-panel2 text-ink">
      <span className="h-2 w-2 rounded-full" style={{ background: m.color }} aria-hidden />
      {m.label}
    </span>
  );
}

export function TierBadge({ tier }: { tier: Tier }) {
  const cls =
    tier === "hot"
      ? "bg-accent text-accentInk border-transparent"
      : tier === "warm"
        ? "border-ink/40 text-ink"
        : "border-line text-muted";
  const icon = tier === "hot" ? "▲" : tier === "warm" ? "●" : "○";
  return (
    <span className={`chip font-mono uppercase tracking-wider ${cls}`}>
      <span aria-hidden>{icon}</span>
      {tier}
    </span>
  );
}

export function ScoreDial({ score, size = 52 }: { score: number; size?: number }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-label={`Score ${score} of 100`} role="img">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--viz-track)" strokeWidth={4} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--viz-bar)"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-sm font-semibold tabular-nums">{score}</span>
    </div>
  );
}

const MODE_META: Record<FeedMode, { label: string; dot: string; hint: string }> = {
  live: { label: "LIVE · Public API", dot: "bg-emerald-500", hint: "All sensors returned live data from the Hacker News Algolia API." },
  partial: { label: "PARTIAL · Live + fallback", dot: "bg-amber-500", hint: "Some sensors failed or returned little; curated sample leads may be mixed in." },
  fallback: { label: "FALLBACK · Cached samples", dot: "bg-rose-500", hint: "Live API unreachable; showing curated, clearly-labelled sample leads." },
};

export function StatusBadge({ mode, loading }: { mode: FeedMode | null; loading: boolean }) {
  if (loading || !mode) {
    return (
      <span className="chip bg-panel font-mono text-muted">
        <span className="h-2 w-2 animate-pulse rounded-full bg-muted" aria-hidden />
        SCANNING…
      </span>
    );
  }
  const m = MODE_META[mode];
  return (
    <span className="chip bg-panel font-mono" title={m.hint}>
      <span className="relative flex h-2 w-2" aria-hidden>
        {mode === "live" && <span className={`absolute inline-flex h-full w-full rounded-full ${m.dot} animate-ping2`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${m.dot}`} />
      </span>
      {m.label}
    </span>
  );
}

export function SourceIcon({ source }: { source: string }) {
  if (source === "hackernews")
    return (
      <span className="grid h-5 w-5 place-items-center rounded bg-[#ff6600] font-mono text-[11px] font-bold text-white" aria-label="Hacker News">
        Y
      </span>
    );
  if (source === "simulated")
    return (
      <span className="grid h-5 w-5 place-items-center rounded bg-accent font-mono text-[10px] font-bold text-accentInk" aria-label="Simulated">
        ⚡
      </span>
    );
  return (
    <span className="grid h-5 w-5 place-items-center rounded border border-line font-mono text-[10px] text-muted" aria-label="Curated sample">
      ◆
    </span>
  );
}
