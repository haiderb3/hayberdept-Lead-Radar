"use client";

import { useState } from "react";
import { STAGES, type ScoredSignal, type Stage } from "@/lib/types";
import { TierBadge, TypePill } from "./ui";

export interface BoardItem {
  signal: ScoredSignal;
  stage: Stage;
  hasDraft: boolean;
}

export default function PipelineBoard({
  items,
  onMove,
  onOpen,
}: {
  items: BoardItem[];
  onMove: (id: string, stage: Stage) => void;
  onOpen: (id: string) => void;
}) {
  const [dragOver, setDragOver] = useState<Stage | null>(null);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {STAGES.map((col, ci) => {
        const colItems = items.filter((i) => i.stage === col.key).sort((a, b) => b.signal.score - a.signal.score);
        return (
          <section
            key={col.key}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(col.key);
            }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain");
              if (id) onMove(id, col.key);
              setDragOver(null);
            }}
            className={`panel flex min-h-[320px] flex-col p-3 transition ${dragOver === col.key ? "border-accent ring-1 ring-accent" : ""}`}
            aria-label={col.label}
          >
            <header className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-muted">0{ci + 1}</span>
                <h3 className="text-sm font-semibold">{col.label}</h3>
              </div>
              <span className="rounded-full bg-panel2 px-2 py-0.5 font-mono text-xs tabular-nums text-muted">{colItems.length}</span>
            </header>
            <div className="scrollbar-thin flex max-h-[560px] flex-1 flex-col gap-2 overflow-y-auto">
              {colItems.length === 0 && (
                <p className="m-auto max-w-[180px] text-center text-xs text-muted">
                  {col.key === "new" ? "No new warm/hot signals. Refresh or simulate one." : "Drag a lead here or use the arrows."}
                </p>
              )}
              {colItems.map(({ signal: s, hasDraft }) => (
                <article
                  key={s.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", s.id)}
                  className="cursor-grab rounded-xl border border-line bg-panel2 p-3 active:cursor-grabbing"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => onOpen(s.id)} className="min-w-0 text-left">
                      <div className="truncate text-sm font-semibold hover:underline">{s.company}</div>
                      <div className="line-clamp-2 text-xs text-muted">{s.title}</div>
                    </button>
                    <span className="font-mono text-lg font-semibold tabular-nums">{s.score}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <TierBadge tier={s.tier} />
                    <TypePill type={s.signalType} />
                    {hasDraft && <span className="chip text-[11px] text-muted">✉ draft</span>}
                  </div>
                  <div className="mt-2 flex justify-between">
                    <button
                      type="button"
                      className="btn px-2 py-0.5 text-xs"
                      disabled={ci === 0}
                      onClick={() => onMove(s.id, STAGES[ci - 1].key)}
                      aria-label={`Move ${s.company} back`}
                    >
                      ←
                    </button>
                    <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => onOpen(s.id)}>
                      Inspect
                    </button>
                    <button
                      type="button"
                      className="btn px-2 py-0.5 text-xs"
                      disabled={ci === STAGES.length - 1}
                      onClick={() => onMove(s.id, STAGES[ci + 1].key)}
                      aria-label={`Move ${s.company} forward`}
                    >
                      →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
