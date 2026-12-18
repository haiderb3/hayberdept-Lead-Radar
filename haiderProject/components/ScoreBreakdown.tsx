"use client";

import { useState } from "react";
import type { FeatureResult } from "@/lib/types";

/**
 * Explainable score: one bar per feature. Each track is the feature's max
 * weight; the fill is its earned contribution. Hover/focus reveals the formula.
 */
export default function ScoreBreakdown({ features, score }: { features: FeatureResult[]; score: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const maxW = Math.max(...features.map((f) => f.weight));

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <p className="eyebrow">Score breakdown · Σ value × weight</p>
        <p className="font-mono text-sm tabular-nums">
          <span className="text-lg font-semibold">{score}</span>
          <span className="text-muted"> / 100</span>
        </p>
      </div>
      <ul className="space-y-2.5">
        {features.map((f) => (
          <li key={f.key}>
            <button
              type="button"
              className="group w-full text-left focus-visible:outline-none"
              onClick={() => setOpen(open === f.key ? null : f.key)}
              onMouseEnter={() => setOpen(f.key)}
              onMouseLeave={() => setOpen(null)}
              aria-expanded={open === f.key}
            >
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="font-medium text-ink">{f.label}</span>
                <span className="shrink-0 font-mono tabular-nums text-muted">
                  <span className="text-ink">+{f.contribution}</span> / {f.weight}
                </span>
              </div>
              {/* track width is proportional to the feature's weight */}
              <div className="mt-1 h-2 rounded-full" style={{ width: `${(f.weight / maxW) * 100}%`, background: "var(--viz-track)" }}>
                <div
                  className="h-2 rounded-full transition-all duration-500"
                  style={{ width: `${f.value * 100}%`, background: "var(--viz-bar)" }}
                />
              </div>
              {open === f.key && (
                <div className="mt-1.5 rounded-lg border border-line bg-panel2 p-2 text-[11px] leading-relaxed text-muted animate-fadein">
                  <div>
                    value = <span className="font-mono text-ink">{f.value.toFixed(2)}</span> · {f.explanation}
                  </div>
                  {f.evidence.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {f.evidence.map((e) => (
                        <span key={e} className="rounded bg-panel px-1.5 py-0.5 font-mono text-ink">
                          {e}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </button>
          </li>
        ))}
      </ul>
      {/* table view for accessibility / screen readers */}
      <table className="sr-only">
        <caption>Feature contributions</caption>
        <thead>
          <tr>
            <th>Feature</th>
            <th>Value</th>
            <th>Weight</th>
            <th>Contribution</th>
          </tr>
        </thead>
        <tbody>
          {features.map((f) => (
            <tr key={f.key}>
              <td>{f.label}</td>
              <td>{f.value}</td>
              <td>{f.weight}</td>
              <td>{f.contribution}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
