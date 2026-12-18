// Shared domain types for HAYBERDEPT RADAR.

export type SignalSource = "hackernews" | "curated" | "simulated";

export type SignalType = "launch" | "funding" | "hiring" | "rebrand" | "growth";

/** A raw, un-scored market signal as ingested from a source. */
export interface RawSignal {
  id: string;
  source: SignalSource;
  /** Human label for the specific feed, e.g. "HN · Launch HN". */
  sourceLabel: string;
  title: string;
  /** Plain-text trigger text (story text, comment body, or title). */
  text: string;
  url: string;
  /** Link to the discussion thread, when different from url. */
  discussionUrl?: string;
  author?: string;
  /** ISO timestamp. */
  createdAt: string;
  points?: number;
  comments?: number;
  /** Best-guess organization / product name. */
  company: string;
}

export type FeatureKey = "trigger" | "creativeNeed" | "recency" | "maturity" | "serviceFit";

export interface FeatureResult {
  key: FeatureKey;
  label: string;
  /** Weight in points (all weights sum to 100). */
  weight: number;
  /** Normalized feature value 0..1. */
  value: number;
  /** value * weight, rounded to 1 decimal. */
  contribution: number;
  /** Matched terms / facts that explain the value. */
  evidence: string[];
  /** One-line explanation of how the value was computed. */
  explanation: string;
}

export type Tier = "hot" | "warm" | "cold";

export type ServiceLine = "Brand Identity" | "Motion & Design Systems" | "Web Experiences" | "Product Storytelling";

export interface ScoredSignal extends RawSignal {
  signalType: SignalType;
  score: number;
  tier: Tier;
  features: FeatureResult[];
  rationale: string;
  /** Which hayberdept service line best matches this lead. */
  recommendedService: ServiceLine;
  pitchAngle: string;
}

export type Stage = "new" | "qualified" | "drafted" | "sent";

export const STAGES: { key: Stage; label: string }[] = [
  { key: "new", label: "New Signal" },
  { key: "qualified", label: "Qualified" },
  { key: "drafted", label: "Outreach Drafted" },
  { key: "sent", label: "Sent / Replied" },
];

export type Tone = "sharp" | "founder" | "audit";
export type Channel = "email" | "linkedin" | "x";

export const TONES: { key: Tone; label: string }[] = [
  { key: "sharp", label: "Sharp & Concise" },
  { key: "founder", label: "Founder-to-Founder" },
  { key: "audit", label: "Creative Audit Hook" },
];

export const CHANNELS: { key: Channel; label: string }[] = [
  { key: "email", label: "Cold Email" },
  { key: "linkedin", label: "LinkedIn DM" },
  { key: "x", label: "X / Twitter DM" },
];

export interface TrackedLead {
  signal: ScoredSignal;
  stage: Stage;
  draft?: string;
  draftEngine?: string;
  notes?: string;
  updatedAt: string;
}

export type FeedMode = "live" | "partial" | "fallback";

export interface SignalsResponse {
  mode: FeedMode;
  fetchedAt: string;
  signals: ScoredSignal[];
  sources: { label: string; ok: boolean; count: number; error?: string }[];
}

export interface OutreachRequest {
  signal: ScoredSignal;
  tone: Tone;
  channel: Channel;
}

export interface OutreachResponse {
  draft: string;
  subject?: string;
  engine: "gemini" | "openai" | "local";
  note?: string;
}
