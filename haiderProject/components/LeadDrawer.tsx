"use client";

import { useEffect } from "react";
import { formatAge } from "@/lib/scoring";
import { STAGES, type ScoredSignal, type Stage, type TrackedLead } from "@/lib/types";
import OutreachComposer from "./OutreachComposer";
import ScoreBreakdown from "./ScoreBreakdown";
import { ScoreDial, SourceIcon, TierBadge, TypePill } from "./ui";

export default function LeadDrawer({
  signal,
  tracked,
  now,
  onClose,
  onStage,
  onSaveDraft,
}: {
  signal: ScoredSignal;
  tracked?: TrackedLead;
  now: number;
  onClose: () => void;
  onStage: (stage: Stage) => void;
  onSaveDraft: (draft: string, engine: string) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const stage = tracked?.stage ?? "new";
  const ageH = (now - new Date(signal.createdAt).getTime()) / 36e5;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Lead: ${signal.company}`}>
      <button type="button" className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} aria-label="Close drawer" />
      <aside className="relative flex h-full w-full max-w-xl flex-col border-l border-line bg-panel shadow-2xl animate-slidein">
        <header className="flex items-start gap-4 border-b border-line p-5">
          <ScoreDial score={signal.score} size={60} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <TierBadge tier={signal.tier} />
              <TypePill type={signal.signalType} />
            </div>
            <h2 className="mt-1.5 font-display text-3xl leading-tight">{signal.company}</h2>
            <p className="text-xs text-muted">
              Recommended offer: <span className="text-ink">{signal.recommendedService}</span>
            </p>
          </div>
          <button type="button" className="btn h-9 w-9 p-0" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="scrollbar-thin flex-1 space-y-6 overflow-y-auto p-5">
          {/* Pipeline stage */}
          <section>
            <p className="eyebrow mb-2">Pipeline stage</p>
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-panel2 p-1">
              {STAGES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => onStage(s.key)}
                  className={`rounded-lg px-1.5 py-1.5 text-[11px] font-medium transition ${
                    stage === s.key ? "bg-ink text-bg" : "text-muted hover:text-ink"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </section>

          {/* Raw signal */}
          <section className="rounded-xl border border-line bg-panel2 p-4">
            <div className="flex items-center gap-2 text-xs text-muted">
              <SourceIcon source={signal.source} />
              <span>{signal.sourceLabel}</span>
              <span>·</span>
              <time dateTime={signal.createdAt} title={new Date(signal.createdAt).toLocaleString()}>
                {formatAge(Math.max(0, ageH))}
              </time>
              {signal.author && (
                <>
                  <span>·</span>
                  <span className="truncate">by {signal.author}</span>
                </>
              )}
            </div>
            <p className="mt-2 font-medium leading-snug">{signal.title}</p>
            <p className="eyebrow mt-3">Raw trigger text</p>
            <p className="mt-1 max-h-40 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-muted scrollbar-thin">{signal.text}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={signal.url} target="_blank" rel="noopener noreferrer" className="btn text-xs">
                Open source ↗
              </a>
              {signal.discussionUrl && signal.discussionUrl !== signal.url && (
                <a href={signal.discussionUrl} target="_blank" rel="noopener noreferrer" className="btn text-xs">
                  HN discussion ↗
                </a>
              )}
            </div>
            {signal.source !== "hackernews" && (
              <p className="mt-2 text-[11px] text-muted">
                This is a {signal.source === "simulated" ? "simulated" : "curated sample"} lead with a fictional company; its link opens a real HN search for the same kind of signal.
              </p>
            )}
          </section>

          {/* AI rationale */}
          <section>
            <p className="eyebrow mb-2">AI rationale</p>
            <p className="text-sm leading-relaxed">{signal.rationale}</p>
            <p className="mt-2 rounded-lg border-l-2 border-accent bg-panel2 px-3 py-2 text-sm text-muted">{signal.pitchAngle}</p>
          </section>

          <section>
            <ScoreBreakdown features={signal.features} score={signal.score} />
          </section>

          <section className="border-t border-line pt-5">
            <OutreachComposer signal={signal} savedDraft={tracked?.draft} onSave={onSaveDraft} />
          </section>
        </div>
      </aside>
    </div>
  );
}
