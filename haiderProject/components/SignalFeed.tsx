"use client";

import { formatAge } from "@/lib/scoring";
import { STAGES, type ScoredSignal, type SignalType, type Stage } from "@/lib/types";
import { SIGNAL_TYPES, ScoreDial, SourceIcon, TierBadge, TypePill, TYPE_META } from "./ui";

export interface FeedFilters {
  q: string;
  types: SignalType[];
  minScore: number;
  sort: "score" | "recent";
  source: "all" | "hackernews" | "curated" | "simulated";
}

export const DEFAULT_FILTERS: FeedFilters = { q: "", types: [], minScore: 0, sort: "score", source: "all" };

export function applyFilters(signals: ScoredSignal[], f: FeedFilters) {
  const q = f.q.trim().toLowerCase();
  return signals
    .filter((s) => (f.types.length ? f.types.includes(s.signalType) : true))
    .filter((s) => s.score >= f.minScore)
    .filter((s) => (f.source === "all" ? true : s.source === f.source))
    .filter((s) => (q ? `${s.company} ${s.title} ${s.text} ${s.sourceLabel}`.toLowerCase().includes(q) : true))
    .sort((a, b) => (f.sort === "score" ? b.score - a.score : Date.parse(b.createdAt) - Date.parse(a.createdAt)));
}

export function FilterBar({ filters, onChange, total, shown }: { filters: FeedFilters; onChange: (f: FeedFilters) => void; total: number; shown: number }) {
  const toggleType = (t: SignalType) =>
    onChange({ ...filters, types: filters.types.includes(t) ? filters.types.filter((x) => x !== t) : [...filters.types, t] });

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          className="input sm:max-w-xs"
          placeholder="Search company, keyword, source…"
          value={filters.q}
          onChange={(e) => onChange({ ...filters, q: e.target.value })}
          aria-label="Search signals"
        />
        <select
          className="input sm:w-40"
          value={filters.source}
          onChange={(e) => onChange({ ...filters, source: e.target.value as FeedFilters["source"] })}
          aria-label="Filter by source"
        >
          <option value="all">All sources</option>
          <option value="hackernews">Hacker News (live)</option>
          <option value="simulated">Simulated</option>
          <option value="curated">Curated samples</option>
        </select>
        <select
          className="input sm:w-40"
          value={filters.sort}
          onChange={(e) => onChange({ ...filters, sort: e.target.value as FeedFilters["sort"] })}
          aria-label="Sort"
        >
          <option value="score">Top score</option>
          <option value="recent">Newest</option>
        </select>
        <label className="flex items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-panel2 px-3 text-xs text-muted">
          Min score
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            value={filters.minScore}
            onChange={(e) => onChange({ ...filters, minScore: Number(e.target.value) })}
            className="accent-[rgb(var(--ink))]"
            aria-label="Minimum score"
          />
          <span className="w-6 font-mono text-ink tabular-nums">{filters.minScore}</span>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {SIGNAL_TYPES.map((t) => {
          const on = filters.types.includes(t);
          return (
            <button
              key={t}
              type="button"
              onClick={() => toggleType(t)}
              aria-pressed={on}
              className={`chip transition ${on ? "border-ink bg-ink text-bg" : "text-muted hover:text-ink"}`}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: TYPE_META[t].color }} aria-hidden />
              {TYPE_META[t].label}
            </button>
          );
        })}
        {(filters.types.length > 0 || filters.q || filters.minScore > 0 || filters.source !== "all") && (
          <button type="button" className="chip text-muted hover:text-ink" onClick={() => onChange(DEFAULT_FILTERS)}>
            Reset
          </button>
        )}
        <span className="ml-auto font-mono text-xs text-muted">
          {shown} / {total} signals
        </span>
      </div>
    </div>
  );
}

export function SignalCard({
  s,
  stage,
  now,
  isNew,
  onOpen,
}: {
  s: ScoredSignal;
  stage: Stage;
  now: number;
  isNew?: boolean;
  onOpen: () => void;
}) {
  const age = formatAge(Math.max(0, (now - Date.parse(s.createdAt)) / 36e5));
  const trig = s.features.find((f) => f.key === "trigger")?.evidence ?? [];
  return (
    <article
      className={`group panel flex gap-4 p-4 transition hover:border-ink/30 ${isNew ? "animate-fadein ring-1 ring-accent" : ""}`}
    >
      <ScoreDial score={s.score} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <SourceIcon source={s.source} />
          <span className="font-medium text-ink">{s.company}</span>
          <span>·</span>
          <span>{s.sourceLabel}</span>
          <span>·</span>
          <time dateTime={s.createdAt} title={new Date(s.createdAt).toLocaleString()}>
            {age}
          </time>
        </div>
        <button type="button" onClick={onOpen} className="mt-1 block text-left font-medium leading-snug hover:underline">
          {s.title}
        </button>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{s.text}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <TierBadge tier={s.tier} />
          <TypePill type={s.signalType} />
          {trig.slice(0, 2).map((t) => (
            <span key={t} className="chip font-mono text-[11px] text-muted">
              “{t}”
            </span>
          ))}
          {stage !== "new" && (
            <span className="chip border-ink/30 text-ink">{STAGES.find((x) => x.key === stage)?.label}</span>
          )}
          <div className="ml-auto flex gap-1.5">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn px-2.5 py-1 text-xs" aria-label={`Open source for ${s.company}`}>
              Source ↗
            </a>
            <button type="button" onClick={onOpen} className="btn-accent px-2.5 py-1 text-xs">
              Inspect
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
