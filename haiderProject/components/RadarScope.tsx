"use client";

import { useState } from "react";
import type { ScoredSignal } from "@/lib/types";
import { SIGNAL_TYPES, TYPE_META } from "./ui";

/**
 * Radar visual: each blip is a lead. Distance from center = 100 - score
 * (hotter leads sit closer to the core). Sector = signal type.
 */
export default function RadarScope({
  signals,
  onSelect,
}: {
  signals: ScoredSignal[];
  onSelect: (id: string) => void;
}) {
  const [hover, setHover] = useState<ScoredSignal | null>(null);
  const size = 300;
  const c = size / 2;
  const R = c - 14;
  const sector = (2 * Math.PI) / SIGNAL_TYPES.length;

  const blips = signals.slice(0, 40).map((s, i) => {
    const t = SIGNAL_TYPES.indexOf(s.signalType);
    // Deterministic jitter inside the sector from the id hash.
    let h = 0;
    for (const ch of s.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const angle = t * sector + sector * (0.15 + 0.7 * ((h % 1000) / 1000)) - Math.PI / 2;
    const dist = 0.1 + 0.9 * (1 - s.score / 100);
    return { s, i, x: c + Math.cos(angle) * R * dist, y: c + Math.sin(angle) * R * dist };
  });

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-auto w-full max-w-[300px]" role="img" aria-label="Lead radar: hotter leads closer to center">
        <defs>
          <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="rgb(var(--accent))" stopOpacity="0" />
            <stop offset="1" stopColor="rgb(var(--accent))" stopOpacity="0.28" />
          </linearGradient>
        </defs>
        {[1, 0.7, 0.4].map((k) => (
          <circle key={k} cx={c} cy={c} r={R * k} fill="none" stroke="rgb(var(--line))" strokeWidth={1} />
        ))}
        {SIGNAL_TYPES.map((t, i) => {
          const a = i * sector - Math.PI / 2;
          const la = a + sector / 2;
          return (
            <g key={t}>
              <line x1={c} y1={c} x2={c + Math.cos(a) * R} y2={c + Math.sin(a) * R} stroke="rgb(var(--line))" strokeWidth={1} />
              <text
                x={c + Math.cos(la) * (R + 2)}
                y={c + Math.sin(la) * (R + 2)}
                fontSize={9}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-muted font-mono uppercase"
              >
                {TYPE_META[t].label}
              </text>
            </g>
          );
        })}
        <text x={c + 4} y={c - R * 0.4 + 10} fontSize={8} className="fill-muted font-mono">70</text>
        <text x={c + 4} y={c - R * 0.7 + 10} fontSize={8} className="fill-muted font-mono">40</text>
        <g style={{ transformOrigin: `${c}px ${c}px` }} className="animate-sweep">
          <path d={`M ${c} ${c} L ${c + R} ${c} A ${R} ${R} 0 0 0 ${c + R * Math.cos(-0.6)} ${c + R * Math.sin(-0.6)} Z`} fill="url(#sweep)" />
        </g>
        <circle cx={c} cy={c} r={3} fill="rgb(var(--accent))" />
        {blips.map(({ s, x, y }) => (
          <g
            key={s.id}
            className="cursor-pointer"
            onMouseEnter={() => setHover(s)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(s)}
            onBlur={() => setHover(null)}
            onClick={() => onSelect(s.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(s.id)}
            tabIndex={0}
            role="button"
            aria-label={`${s.company}, score ${s.score}`}
          >
            <circle cx={x} cy={y} r={11} fill="transparent" />
            <circle
              cx={x}
              cy={y}
              r={hover?.id === s.id ? 6 : 4.5}
              fill={TYPE_META[s.signalType].color}
              stroke="rgb(var(--panel))"
              strokeWidth={2}
            />
          </g>
        ))}
      </svg>
      <div className="pointer-events-none mt-2 h-10 text-center text-xs">
        {hover ? (
          <>
            <div className="truncate font-medium text-ink">{hover.company}</div>
            <div className="font-mono text-muted">
              {TYPE_META[hover.signalType].label} · score {hover.score}
            </div>
          </>
        ) : (
          <div className="pt-2 text-muted">Hover a blip · closer to center = hotter lead</div>
        )}
      </div>
    </div>
  );
}
