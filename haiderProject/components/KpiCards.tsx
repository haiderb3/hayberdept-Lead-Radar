"use client";

export interface Kpi {
  label: string;
  value: string | number;
  sub: string;
  highlight?: boolean;
}

export default function KpiCards({ items }: { items: Kpi[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {items.map((k) => (
        <div
          key={k.label}
          className={`panel p-4 ${k.highlight ? "border-transparent bg-accent text-accentInk" : ""}`}
        >
          <p className={`font-mono text-[11px] uppercase tracking-[0.14em] ${k.highlight ? "text-accentInk/70" : "text-muted"}`}>{k.label}</p>
          <p className="mt-2 font-display text-4xl leading-none tabular-nums">{k.value}</p>
          <p className={`mt-2 text-xs ${k.highlight ? "text-accentInk/70" : "text-muted"}`}>{k.sub}</p>
        </div>
      ))}
    </div>
  );
}
