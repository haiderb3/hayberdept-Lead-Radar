"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { clearState, exportCSV, exportJSON, loadState, saveState, type ExportRow } from "@/lib/client";
import { simulateSignal } from "@/lib/fallback-leads";
import { scoreSignal } from "@/lib/scoring";
import type { FeedMode, ScoredSignal, SignalsResponse, Stage, TrackedLead } from "@/lib/types";
import KpiCards from "./KpiCards";
import LeadDrawer from "./LeadDrawer";
import Methodology from "./Methodology";
import PipelineBoard, { type BoardItem } from "./PipelineBoard";
import RadarScope from "./RadarScope";
import { applyFilters, DEFAULT_FILTERS, FilterBar, SignalCard, type FeedFilters } from "./SignalFeed";
import { SIGNAL_TYPES, StatusBadge, TYPE_META } from "./ui";

type Tab = "radar" | "pipeline" | "method";

export default function Dashboard() {
  const [apiSignals, setApiSignals] = useState<ScoredSignal[]>([]);
  const [simulated, setSimulated] = useState<ScoredSignal[]>([]);
  const [tracked, setTracked] = useState<Record<string, TrackedLead>>({});
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<FeedMode | null>(null);
  const [sources, setSources] = useState<SignalsResponse["sources"]>([]);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("radar");
  const [filters, setFilters] = useState<FeedFilters>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newId, setNewId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [dark, setDark] = useState(true);
  const [llm, setLlm] = useState("local");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // ---- persistence -----------------------------------------------------------
  useEffect(() => {
    const s = loadState();
    setTracked(s.tracked);
    setSimulated(s.simulated);
    setDark(document.documentElement.classList.contains("dark"));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveState({ tracked, simulated });
  }, [tracked, simulated, hydrated]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // ---- data ------------------------------------------------------------------
  const refresh = useCallback(
    async (forceFallback = false) => {
      setLoading(true);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20_000);
      try {
        const res = await fetch(`/api/signals${forceFallback ? "?mode=fallback" : ""}`, { cache: "no-store", signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as SignalsResponse;
        setApiSignals(data.signals);
        setMode(data.mode);
        setSources(data.sources);
        setFetchedAt(data.fetchedAt);
        setNow(Date.now());
        flash(
          data.mode === "live"
            ? `Radar synced: ${data.signals.length} live signals`
            : data.mode === "partial"
              ? "Radar synced: partial live data, some fallback samples"
              : "Live API unavailable: showing curated fallback leads",
        );
      } catch {
        // Even our own API failed (offline?): score curated leads in the browser.
        const { curatedLeads } = await import("@/lib/fallback-leads");
        const t = Date.now();
        setApiSignals(curatedLeads(t).map((r) => scoreSignal(r, t)).sort((a, b) => b.score - a.score));
        setMode("fallback");
        setSources([{ label: "In-browser fallback", ok: true, count: 8 }]);
        setFetchedAt(new Date(t).toISOString());
        flash("Offline: using in-browser fallback leads");
      } finally {
        clearTimeout(timer);
        setLoading(false);
      }
    },
    [flash],
  );

  useEffect(() => {
    refresh();
    fetch("/api/health")
      .then((r) => r.json())
      .then((d: { llm?: string }) => setLlm(d.llm ?? "local"))
      .catch(() => setLlm("local"));
  }, [refresh]);

  const simulate = () => {
    const s = scoreSignal(simulateSignal());
    setSimulated((prev) => [s, ...prev].slice(0, 20));
    setNewId(s.id);
    setTab("radar");
    setFilters(DEFAULT_FILTERS);
    flash(`New signal: ${s.company} (${s.score}/100)`);
    setTimeout(() => setNewId((id) => (id === s.id ? null : id)), 4000);
  };

  // ---- derived ---------------------------------------------------------------
  const allSignals = useMemo(() => {
    const seen = new Set<string>();
    return [...simulated, ...apiSignals].filter((s) => !seen.has(s.id) && seen.add(s.id));
  }, [simulated, apiSignals]);

  const byId = useMemo(() => {
    const m = new Map<string, ScoredSignal>();
    Object.values(tracked).forEach((t) => m.set(t.signal.id, t.signal));
    allSignals.forEach((s) => m.set(s.id, s));
    return m;
  }, [allSignals, tracked]);

  const filtered = useMemo(() => {
    const list = applyFilters(allSignals, filters);
    if (newId) {
      const i = list.findIndex((s) => s.id === newId);
      if (i > 0) list.unshift(...list.splice(i, 1));
    }
    return list;
  }, [allSignals, filters, newId]);

  const stageOf = useCallback((id: string): Stage => tracked[id]?.stage ?? "new", [tracked]);

  const boardItems: BoardItem[] = useMemo(() => {
    const items: BoardItem[] = Object.values(tracked).map((t) => ({ signal: byId.get(t.signal.id) ?? t.signal, stage: t.stage, hasDraft: Boolean(t.draft) }));
    allSignals
      .filter((s) => !tracked[s.id] && s.score >= 50)
      .slice(0, 15)
      .forEach((s) => items.push({ signal: s, stage: "new", hasDraft: false }));
    return items;
  }, [tracked, allSignals, byId]);

  const counts = useMemo(() => {
    const t = Object.values(tracked);
    return {
      qualified: t.filter((x) => x.stage === "qualified").length,
      drafted: t.filter((x) => x.stage === "drafted").length,
      sent: t.filter((x) => x.stage === "sent").length,
    };
  }, [tracked]);

  const hot = allSignals.filter((s) => s.tier === "hot").length;
  const avg = allSignals.length ? Math.round(allSignals.reduce((a, s) => a + s.score, 0) / allSignals.length) : 0;
  const liveCount = allSignals.filter((s) => s.source === "hackernews").length;

  // ---- mutations -------------------------------------------------------------
  const setStage = useCallback(
    (id: string, stage: Stage) => {
      const signal = byId.get(id);
      if (!signal) return;
      setTracked((prev) => ({
        ...prev,
        [id]: { ...(prev[id] ?? {}), signal, stage, updatedAt: new Date().toISOString() },
      }));
    },
    [byId],
  );

  const saveDraft = (id: string, draft: string, engine: string) => {
    const signal = byId.get(id);
    if (!signal) return;
    setTracked((prev) => {
      const cur = prev[id];
      const stage: Stage = cur?.stage === "sent" ? "sent" : "drafted";
      return { ...prev, [id]: { ...(cur ?? {}), signal, stage, draft, draftEngine: engine, updatedAt: new Date().toISOString() } };
    });
    flash("Draft saved · moved to Outreach Drafted");
  };

  const exportRows = (): ExportRow[] =>
    Object.values(tracked)
      .filter((t) => t.stage !== "new")
      .map((t) => ({ stage: t.stage, signal: t.signal, draft: t.draft }));

  const doExport = (kind: "json" | "csv") => {
    const rows = exportRows();
    if (rows.length === 0) {
      flash("Nothing to export yet. Qualify a lead first.");
      return;
    }
    if (kind === "json") exportJSON(rows, "hayberdept-qualified-leads");
    else exportCSV(rows, "hayberdept-qualified-leads");
  };

  const exportFeed = () => {
    if (filtered.length === 0) return flash("No signals to export.");
    exportCSV(filtered.map((s) => ({ stage: stageOf(s.id), signal: s, draft: tracked[s.id]?.draft })), "hayberdept-radar-feed");
  };

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("hr-theme", next ? "dark" : "light");
    } catch {
      /* ignore */
    }
  };

  const resetPipeline = () => {
    if (!window.confirm("Clear all pipeline stages, drafts and simulated signals stored in this browser?")) return;
    clearState();
    setTracked({});
    setSimulated([]);
    flash("Local pipeline cleared");
  };

  const selected = selectedId ? byId.get(selectedId) : undefined;
  const typeCounts = SIGNAL_TYPES.map((t) => ({ t, n: allSignals.filter((s) => s.signalType === t).length }));
  const maxTypeCount = Math.max(1, ...typeCounts.map((x) => x.n));

  return (
    <div className="relative min-h-screen">
      <div className="grid-backdrop pointer-events-none absolute inset-x-0 top-0 h-[520px]" aria-hidden />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <div className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-xl bg-[#090a0c] ring-1 ring-line">
              <div className="absolute inset-0 origin-center animate-sweep bg-[conic-gradient(from_0deg,transparent_0deg,rgb(var(--accent)/0.6)_40deg,transparent_60deg)]" />
              <span className="relative h-2 w-2 rounded-full bg-accent" />
            </div>
            <div className="leading-tight">
              <div className="font-mono text-sm font-bold tracking-[0.2em]">HAYBERDEPT RADAR</div>
              <div className="text-[11px] text-muted">Live lead discovery & outreach · hayberdept studio</div>
            </div>
          </div>

          <nav className="order-3 flex w-full gap-1 rounded-full border border-line bg-panel p-1 md:order-none md:ml-6 md:w-auto" aria-label="Sections">
            {(
              [
                ["radar", "Radar"],
                ["pipeline", "Pipeline"],
                ["method", "AI Methodology"],
              ] as [Tab, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                aria-current={tab === k ? "page" : undefined}
                className={`flex-1 rounded-full px-4 py-1.5 text-sm font-medium transition md:flex-none ${tab === k ? "bg-ink text-bg" : "text-muted hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <StatusBadge mode={mode} loading={loading} />
            <button type="button" className="btn" onClick={() => refresh()} disabled={loading} title="Re-query live public APIs">
              <span className={loading ? "animate-spin" : ""} aria-hidden>
                ↻
              </span>
              Refresh radar
            </button>
            <button type="button" className="btn-accent" onClick={simulate}>
              ⚡ Simulate live signal
            </button>
            <button type="button" className="btn h-9 w-9 p-0" onClick={toggleTheme} aria-label={`Switch to ${dark ? "light" : "dark"} mode`}>
              {dark ? "☀" : "☾"}
            </button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-[1400px] space-y-6 px-4 py-6 md:px-8 md:py-8">
        {tab !== "method" && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Intent-driven lead radar</p>
                <h1 className="mt-1 font-display text-4xl leading-[1.05] md:text-6xl">
                  Who needs <em className="text-muted">great design</em> right now?
                </h1>
              </div>
              <p className="font-mono text-xs text-muted">
                {fetchedAt ? `Last sync ${new Date(fetchedAt).toLocaleTimeString()}` : "Syncing…"} · LLM: {llm === "local" ? "local engine" : llm}
              </p>
            </div>

            <KpiCards
              items={[
                { label: "Signals detected", value: allSignals.length, sub: `${liveCount} live from Hacker News` },
                { label: "Hot leads", value: hot, sub: "score ≥ 70", highlight: true },
                { label: "Avg intent score", value: avg, sub: "across all signals" },
                { label: "Qualified", value: counts.qualified, sub: "in pipeline" },
                { label: "Drafted / Sent", value: `${counts.drafted}/${counts.sent}`, sub: "outreach progress" },
              ]}
            />
          </>
        )}

        {tab === "radar" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="space-y-4 lg:col-span-8">
              <div className="panel p-4">
                <FilterBar filters={filters} onChange={setFilters} total={allSignals.length} shown={filtered.length} />
              </div>
              <div className="space-y-3">
                {loading && allSignals.length === 0 &&
                  Array.from({ length: 4 }).map((_, i) => <div key={i} className="panel h-32 animate-pulse" />)}
                {!loading && filtered.length === 0 && (
                  <div className="panel p-10 text-center text-sm text-muted">
                    No signals match these filters.{" "}
                    <button type="button" className="underline" onClick={() => setFilters(DEFAULT_FILTERS)}>
                      Reset filters
                    </button>
                  </div>
                )}
                {filtered.map((s) => (
                  <SignalCard key={s.id} s={s} stage={stageOf(s.id)} now={now} isNew={s.id === newId} onOpen={() => setSelectedId(s.id)} />
                ))}
              </div>
            </section>

            <aside className="space-y-4 lg:col-span-4">
              <div className="panel p-5 lg:sticky lg:top-24">
                <div className="flex items-center justify-between">
                  <p className="eyebrow">Radar scope</p>
                  <button type="button" className="text-xs text-muted underline hover:text-ink" onClick={exportFeed}>
                    Export feed CSV
                  </button>
                </div>
                <div className="mt-3 flex justify-center">
                  <RadarScope signals={filtered} onSelect={setSelectedId} />
                </div>

                <div className="mt-4 border-t border-line pt-4">
                  <p className="eyebrow mb-2">Signal mix</p>
                  <ul className="space-y-1.5">
                    {typeCounts.map(({ t, n }) => (
                      <li key={t} className="flex items-center gap-2 text-xs">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: TYPE_META[t].color }} aria-hidden />
                        <span className="w-16 text-ink">{TYPE_META[t].label}</span>
                        <span className="h-1.5 flex-1 rounded-full" style={{ background: "var(--viz-track)" }}>
                          <span className="block h-1.5 rounded-full" style={{ width: `${(n / maxTypeCount) * 100}%`, background: "var(--viz-bar)" }} />
                        </span>
                        <span className="w-6 text-right font-mono tabular-nums text-muted">{n}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <details className="mt-4 border-t border-line pt-4">
                  <summary className="eyebrow cursor-pointer">Sensor status ({sources.filter((s) => s.ok).length}/{sources.length} ok)</summary>
                  <ul className="mt-2 space-y-1">
                    {sources.map((s) => (
                      <li key={s.label} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-1.5 truncate">
                          <span aria-hidden>{s.ok ? "✓" : "✕"}</span>
                          <span className="truncate">{s.label}</span>
                        </span>
                        <span className="shrink-0 font-mono text-muted" title={s.error}>
                          {s.ok ? `${s.count}` : (s.error ?? "error").slice(0, 24)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="btn mt-3 w-full text-xs" onClick={() => refresh(true)} disabled={loading}>
                    Test fallback mode (demo resilience)
                  </button>
                </details>
              </div>
            </aside>
          </div>
        )}

        {tab === "pipeline" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Drag cards between stages or use the arrows. Warm and hot signals (score ≥ 50) appear in <span className="text-ink">New Signal</span> automatically. Progress is saved in this browser.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn" onClick={() => doExport("json")}>
                  Export qualified JSON
                </button>
                <button type="button" className="btn" onClick={() => doExport("csv")}>
                  Export qualified CSV
                </button>
                <button type="button" className="btn text-muted" onClick={resetPipeline}>
                  Reset
                </button>
              </div>
            </div>
            <PipelineBoard
              items={boardItems}
              onMove={(id, st) => {
                setStage(id, st);
                flash(`Moved to ${st === "new" ? "New Signal" : st === "qualified" ? "Qualified" : st === "drafted" ? "Outreach Drafted" : "Sent / Replied"}`);
              }}
              onOpen={setSelectedId}
            />
          </section>
        )}

        {tab === "method" && <Methodology llm={llm} />}

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-6 text-xs text-muted">
          <span>HAYBERDEPT RADAR · built for hayberdept: brand identity, motion & design systems, web experiences, product storytelling.</span>
          <span>
            Live data:{" "}
            <a className="underline hover:text-ink" href="https://hn.algolia.com/api" target="_blank" rel="noopener noreferrer">
              HN Algolia API
            </a>
          </span>
        </footer>
      </main>

      {selected && (
        <LeadDrawer
          signal={selected}
          tracked={tracked[selected.id]}
          now={now}
          onClose={() => setSelectedId(null)}
          onStage={(st) => setStage(selected.id, st)}
          onSaveDraft={(d, e) => saveDraft(selected.id, d, e)}
        />
      )}

      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-full border border-line bg-ink px-4 py-2 text-sm text-bg shadow-xl animate-fadein">
          {toast}
        </div>
      )}
    </div>
  );
}
