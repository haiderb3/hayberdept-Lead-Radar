"use client";
// Browser-only helpers: persistence + export.

import type { ScoredSignal, TrackedLead } from "./types";

const KEY = "hayberdept-radar:v1";

export interface PersistedState {
  tracked: Record<string, TrackedLead>;
  simulated: ScoredSignal[];
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { tracked: {}, simulated: [] };
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return { tracked: parsed.tracked ?? {}, simulated: parsed.simulated ?? [] };
  } catch {
    return { tracked: {}, simulated: [] };
  }
}

export function saveState(state: PersistedState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or disabled: app keeps working in-memory */
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ExportRow {
  stage: string;
  signal: ScoredSignal;
  draft?: string;
}

function toPlain(r: ExportRow) {
  const s = r.signal;
  return {
    company: s.company,
    stage: r.stage,
    score: s.score,
    tier: s.tier,
    signal_type: s.signalType,
    recommended_service: s.recommendedService,
    title: s.title,
    source: s.sourceLabel,
    url: s.url,
    discussion_url: s.discussionUrl ?? "",
    created_at: s.createdAt,
    rationale: s.rationale,
    ...Object.fromEntries(s.features.map((f) => [`f_${f.key}`, f.contribution])),
    draft: r.draft ?? "",
  };
}

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");

export function exportJSON(rows: ExportRow[], name = "hayberdept-leads") {
  download(`${name}-${stamp()}.json`, JSON.stringify(rows.map(toPlain), null, 2), "application/json");
}

export function exportCSV(rows: ExportRow[], name = "hayberdept-leads") {
  const plain = rows.map(toPlain);
  if (plain.length === 0) return;
  const headers = Object.keys(plain[0]);
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(","), ...plain.map((p) => headers.map((h) => esc((p as Record<string, unknown>)[h])).join(","))].join("\n");
  download(`${name}-${stamp()}.csv`, csv, "text/csv;charset=utf-8");
}
