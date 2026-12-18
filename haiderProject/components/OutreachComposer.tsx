"use client";

import { useEffect, useState } from "react";
import { localDraft } from "@/lib/outreach";
import { CHANNELS, TONES, type Channel, type OutreachResponse, type ScoredSignal, type Tone } from "@/lib/types";

export default function OutreachComposer({
  signal,
  savedDraft,
  onSave,
}: {
  signal: ScoredSignal;
  savedDraft?: string;
  onSave: (draft: string, engine: string) => void;
}) {
  const [tone, setTone] = useState<Tone>("sharp");
  const [channel, setChannel] = useState<Channel>("email");
  const [text, setText] = useState(savedDraft ?? "");
  const [engine, setEngine] = useState<string>(savedDraft ? "saved" : "");
  const [note, setNote] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setText(savedDraft ?? "");
    setEngine(savedDraft ? "saved" : "");
    setNote("");
  }, [signal.id, savedDraft]);

  async function generate() {
    setBusy(true);
    setNote("");
    try {
      const res = await fetch("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signal, tone, channel }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as OutreachResponse;
      setText(data.subject ? `Subject: ${data.subject}\n\n${data.draft}` : data.draft);
      setEngine(data.engine);
      setNote(data.note ?? "");
    } catch {
      // Network/API failure: generate locally in the browser so the demo never breaks.
      const d = localDraft(signal, tone, channel);
      setText(d.subject ? `Subject: ${d.subject}\n\n${d.draft}` : d.draft);
      setEngine("local");
      setNote("API unreachable; drafted in-browser with the local template engine.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }

  const limit = channel === "x" ? 280 : channel === "linkedin" ? 600 : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="eyebrow">Outreach composer</p>
        {engine && (
          <span className="chip font-mono text-muted">
            engine: <span className="text-ink">{engine === "local" ? "local templates" : engine}</span>
          </span>
        )}
      </div>

      <div className="space-y-2">
        <Segmented label="Channel" options={CHANNELS} value={channel} onChange={setChannel} />
        <Segmented label="Tone" options={TONES} value={tone} onChange={setTone} />
      </div>

      <button type="button" className="btn-accent w-full" onClick={generate} disabled={busy}>
        {busy ? "Synthesizing grounded draft…" : text ? "Regenerate draft" : "Generate grounded draft"}
      </button>

      {note && <p className="text-[11px] text-muted">{note}</p>}

      <div className="relative">
        <textarea
          className="input min-h-[220px] resize-y font-mono text-[12.5px] leading-relaxed"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Pick a channel and tone, then generate. Every draft cites the detected signal. Edit freely before saving."
          aria-label="Outreach draft"
        />
        {limit && text && (
          <span className={`absolute bottom-2 right-3 font-mono text-[10px] ${text.length > limit ? "text-rose-500" : "text-muted"}`}>
            {text.length}/{limit}
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <button type="button" className="btn flex-1" onClick={copy} disabled={!text}>
          {copied ? "Copied ✓" : "Copy"}
        </button>
        <button type="button" className="btn flex-1" onClick={() => onSave(text, engine || "manual")} disabled={!text}>
          Save draft → Outreach Drafted
        </button>
      </div>
      <p className="text-[11px] leading-relaxed text-muted">
        Human-in-the-loop: nothing is sent automatically. Verify the cited signal, edit, then send from your own inbox.
      </p>
    </div>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { key: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="w-14 font-mono text-[10px] uppercase tracking-wider text-muted">{label}</span>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={`rounded-full border px-2.5 py-1 text-xs transition ${
            value === o.key ? "border-ink bg-ink text-bg" : "border-line text-muted hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
