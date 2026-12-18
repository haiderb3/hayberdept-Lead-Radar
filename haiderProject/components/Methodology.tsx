"use client";

import { RECENCY_HALF_LIFE_H, WEIGHTS } from "@/lib/scoring";

const STEPS = [
  {
    n: "01",
    title: "Signal Ingestion",
    body: "Five keyless Hacker News Algolia sensors (Launch HN, Show HN, Funding, Rebrand/Redesign, and design/frontend posts from the monthly “Who is hiring?” thread) run in parallel on the server, each with a 4.5s timeout. If live data is thin or unreachable the radar degrades to clearly-labelled curated samples instead of crashing.",
    tag: "Perception",
  },
  {
    n: "02",
    title: "Feature Extraction",
    body: "A rule-based NLP layer (regex lexicons, a classic symbolic-AI technique) turns raw text into five normalized features in [0, 1]: trigger strength, creative-need keywords, recency, traction, and segment fit. Every matched term is kept as evidence.",
    tag: "Knowledge representation",
  },
  {
    n: "03",
    title: "Intent Scoring",
    body: "A transparent linear model: score = Σ valueᵢ × weightᵢ, where the weights sum to 100. Leads are tiered Hot (≥70), Warm (≥50) or Cold. The model is deliberately inspectable. It is not a black box, so every point is traceable to evidence.",
    tag: "Utility function",
  },
  {
    n: "04",
    title: "Grounded Outreach Generation",
    body: "Drafts are generated from the detected signal only. With GEMINI_API_KEY / OPENAI_API_KEY set, a server-side LLM receives a grounded prompt (signal + features + rules forbidding invented facts). Without a key, or if the LLM fails or times out, a deterministic template engine produces the draft.",
    tag: "Generative AI + fallback",
  },
  {
    n: "05",
    title: "Human-in-the-Loop Review",
    body: "Nothing is sent automatically. A person inspects the rationale, verifies the cited source link, edits the draft, and moves the lead through the pipeline. The AI recommends and the human decides.",
    tag: "Agent oversight",
  },
];

const FEATURES: { key: keyof typeof WEIGHTS; name: string; formula: string; why: string }[] = [
  { key: "trigger", name: "Launch / Funding / Hiring / Rebrand Signal", formula: "max(strength) + 0.1 × (distinct triggers − 1)", why: "Buying intent: moments when companies spend on brand." },
  { key: "creativeNeed", name: "Creative / Design Need Keywords", formula: "min(1, matched creative terms / 4)", why: "Direct evidence of a need hayberdept sells." },
  { key: "recency", name: "Recency Decay", formula: `0.5 ^ (age_hours / ${RECENCY_HALF_LIFE_H})`, why: "Outreach timing matters; intent fades." },
  { key: "maturity", name: "Company / Project Maturity", formula: "log10(1 + points + 2·comments) / log10(501)", why: "Traction proxies budget and legitimacy (log-scaled)." },
  { key: "serviceFit", name: "Agency Segment Fit", formula: "min(1, matched segments / 2)", why: "SaaS, dev tools, AI, consumer and vertical startups are the core ICP." },
];

export default function Methodology({ llm }: { llm: string }) {
  return (
    <div className="space-y-8">
      <section className="panel overflow-hidden p-6 md:p-8">
        <p className="eyebrow">Intro to AI · course overview</p>
        <h2 className="mt-2 max-w-3xl font-display text-4xl leading-tight md:text-5xl">
          From raw internet chatter to a <em>human-approved</em> pitch, in five inspectable steps.
        </h2>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          HAYBERDEPT RADAR is a small intelligent agent. It perceives its environment (public signals), reasons about them with
          an explainable utility function, acts by drafting outreach, and defers final decisions to a human.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="chip font-mono">
            LLM engine: <span className="text-ink">{llm === "local" ? "local deterministic (no key)" : llm}</span>
          </span>
          <span className="chip font-mono">Secrets: server-only env vars</span>
          <span className="chip font-mono">Timeouts: 4.5s sensors · 9s LLM</span>
        </div>
      </section>

      <ol className="grid gap-3 md:grid-cols-5">
        {STEPS.map((s, i) => (
          <li key={s.n} className="panel relative p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-2xl font-semibold text-muted">{s.n}</span>
              {i < STEPS.length - 1 && <span className="hidden font-mono text-muted md:block" aria-hidden>→</span>}
            </div>
            <h3 className="mt-3 font-semibold">{s.title}</h3>
            <span className="chip mt-1.5 text-[10px] text-muted">{s.tag}</span>
            <p className="mt-2 text-xs leading-relaxed text-muted">{s.body}</p>
          </li>
        ))}
      </ol>

      <section className="panel p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-3xl">The scoring model</h3>
          <code className="rounded-lg bg-panel2 px-3 py-1.5 font-mono text-xs">score = Σ valueᵢ × weightᵢ · Σ weights = 100</code>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="py-2 pr-3 font-medium">Feature</th>
                <th className="py-2 pr-3 font-medium">Weight</th>
                <th className="py-2 pr-3 font-medium">Value formula (0–1)</th>
                <th className="py-2 font-medium">Why it matters</th>
              </tr>
            </thead>
            <tbody>
              {FEATURES.map((f) => (
                <tr key={f.key} className="border-b border-line/60 align-top">
                  <td className="py-3 pr-3 font-medium">{f.name}</td>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 font-mono tabular-nums">{WEIGHTS[f.key]}</span>
                      <span className="h-2 rounded-full" style={{ width: WEIGHTS[f.key] * 2.4, background: "var(--viz-bar)" }} aria-hidden />
                    </div>
                  </td>
                  <td className="py-3 pr-3 font-mono text-xs text-muted">{f.formula}</td>
                  <td className="py-3 text-xs text-muted">{f.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel p-6">
          <h3 className="font-semibold">Why a transparent model rather than a black box?</h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>There is no labelled dataset of “good leads” to train on, so expert-weighted features are the honest baseline.</li>
            <li>Every point is traceable to an evidence term, so it is easy to debug and to defend in a demo.</li>
            <li>Deterministic: the same input always gives the same score, which makes it reproducible for grading.</li>
            <li>Next step: log human stage moves as labels and fit the weights with logistic regression.</li>
          </ul>
        </section>
        <section className="panel p-6">
          <h3 className="font-semibold">Limitations & responsible use</h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
            <li>Keyword lexicons miss sarcasm and context, and can over-score posts that merely mention “design”.</li>
            <li>HN skews toward dev-tools and AI, so the lead pool is biased toward that segment.</li>
            <li>Company names are heuristically extracted and may be wrong. Verify them before contacting anyone.</li>
            <li>Only public posts are used, no personal data is scraped, and a human sends every message.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
