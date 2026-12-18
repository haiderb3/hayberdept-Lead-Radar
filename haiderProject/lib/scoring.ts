// Transparent, deterministic Lead Fit & Buying Intent scoring.
// Pure functions only: runs identically on the server and in the browser,
// so reviewers can inspect every weight and every matched term.

import type {
  FeatureResult,
  RawSignal,
  ScoredSignal,
  ServiceLine,
  SignalType,
  Tier,
} from "./types";

/** Feature weights in points. They sum to 100, so score = Σ value·weight. */
export const WEIGHTS = {
  trigger: 30,
  creativeNeed: 25,
  recency: 20,
  maturity: 15,
  serviceFit: 10,
} as const;

/** Recency half-life in hours: a signal loses half its recency value every 72h. */
export const RECENCY_HALF_LIFE_H = 72;

/** Trigger lexicon: phrase -> [signal type, strength 0..1]. */
const TRIGGERS: { re: RegExp; term: string; type: SignalType; strength: number }[] = [
  { re: /\blaunch hn\b/i, term: "Launch HN", type: "launch", strength: 1 },
  { re: /\bshow hn\b/i, term: "Show HN", type: "launch", strength: 0.6 },
  { re: /\b(just )?launch(ed|ing)?\b/i, term: "launch", type: "launch", strength: 0.7 },
  { re: /\b(public beta|now live|out of beta|v1\.0|1\.0 release)\b/i, term: "release", type: "launch", strength: 0.6 },
  { re: /\b(raised?|raising|closes?) (a |our )?\$?\d+(\.\d+)?\s?(m|mm|million|k|b)\b/i, term: "raised $", type: "funding", strength: 1 },
  { re: /\bseries [abc]\b/i, term: "Series round", type: "funding", strength: 1 },
  { re: /\b(seed|pre-seed) (round|funding)\b/i, term: "seed round", type: "funding", strength: 0.9 },
  { re: /\b(yc|y combinator) ?\(?[swfx]\d{2}\)?/i, term: "YC batch", type: "funding", strength: 0.7 },
  { re: /\bbacked by\b/i, term: "backed by", type: "funding", strength: 0.6 },
  { re: /\brebrand(ed|ing)?\b/i, term: "rebrand", type: "rebrand", strength: 1 },
  { re: /\b(new (brand|identity|logo|name)|renam(ed|ing) to)\b/i, term: "new identity", type: "rebrand", strength: 0.9 },
  { re: /\bredesign(ed)?\b/i, term: "redesign", type: "rebrand", strength: 0.8 },
  { re: /\b(hiring|we'?re hiring|is hiring|join our team)\b/i, term: "hiring", type: "hiring", strength: 0.9 },
  { re: /\b(founding|senior|lead|staff)? ?(product designer|brand designer|ui\/?ux|design engineer|frontend engineer|front-end engineer|motion designer)\b/i, term: "design/frontend role", type: "hiring", strength: 1 },
  { re: /\b(\d{2,3}k\+? (users|customers|stars|downloads)|grew \d+|growing fast|\d+x growth|arr)\b/i, term: "growth metric", type: "growth", strength: 0.8 },
  { re: /\b(waitlist|early access)\b/i, term: "waitlist", type: "growth", strength: 0.5 },
];

/** Creative-need lexicon (what hayberdept can help with). */
const CREATIVE_TERMS: { re: RegExp; term: string; service: ServiceLine }[] = [
  { re: /\bbrand(ing)?\b/i, term: "brand", service: "Brand Identity" },
  { re: /\b(logo|identity|visual identity|typography|wordmark)\b/i, term: "identity", service: "Brand Identity" },
  { re: /\b(design system|component library|ui kit|tokens?)\b/i, term: "design system", service: "Motion & Design Systems" },
  { re: /\b(motion|animation|animated|lottie|3d)\b/i, term: "motion", service: "Motion & Design Systems" },
  { re: /\b(ui|ux|user experience|interface|figma)\b/i, term: "UI/UX", service: "Motion & Design Systems" },
  { re: /\b(landing page|website|homepage|marketing site|web app)\b/i, term: "website", service: "Web Experiences" },
  { re: /\b(frontend|front-end|react|next\.?js|webgl|three\.js)\b/i, term: "frontend", service: "Web Experiences" },
  { re: /\b(onboarding|conversion|signup)\b/i, term: "onboarding", service: "Web Experiences" },
  { re: /\b(story|storytelling|narrative|pitch deck|demo video|explainer)\b/i, term: "storytelling", service: "Product Storytelling" },
  { re: /\b(positioning|messaging|go-to-market|gtm)\b/i, term: "positioning", service: "Product Storytelling" },
  { re: /\b(designer|design)\b/i, term: "design", service: "Brand Identity" },
];

/** Audience / market-fit lexicon: segments hayberdept serves best. */
const FIT_TERMS: { re: RegExp; term: string }[] = [
  { re: /\b(saas|b2b|platform)\b/i, term: "SaaS/B2B" },
  { re: /\b(developer|devtools?|api|sdk|open[- ]source|cli)\b/i, term: "dev tools" },
  { re: /\b(ai|llm|agent|gpt|machine learning|ml)\b/i, term: "AI product" },
  { re: /\b(consumer|app store|ios|android|mobile app)\b/i, term: "consumer app" },
  { re: /\b(fintech|health|climate|edtech|marketplace)\b/i, term: "vertical startup" },
  { re: /\b(startup|founder|co-founder|team of)\b/i, term: "startup team" },
];

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

function feature(
  key: FeatureResult["key"],
  label: string,
  value: number,
  evidence: string[],
  explanation: string,
): FeatureResult {
  const weight = WEIGHTS[key];
  const v = clamp01(value);
  return { key, label, weight, value: round1(v * 100) / 100, contribution: round1(v * weight), evidence, explanation };
}

/** Detect trigger phrases. Value = strongest trigger + 0.1 per extra distinct trigger. */
export function extractTrigger(text: string) {
  const hits = TRIGGERS.filter((t) => t.re.test(text));
  if (hits.length === 0) return { value: 0, type: "growth" as SignalType, evidence: [] as string[] };
  const sorted = [...hits].sort((a, b) => b.strength - a.strength);
  const distinct = Array.from(new Set(hits.map((h) => h.term)));
  return {
    value: clamp01(sorted[0].strength + 0.1 * (distinct.length - 1)),
    type: sorted[0].type,
    evidence: distinct,
  };
}

/** Recency: exponential decay with a fixed half-life. */
export function recencyValue(createdAt: string, now: number = Date.now()) {
  const ageH = Math.max(0, (now - new Date(createdAt).getTime()) / 36e5);
  return { value: Math.pow(0.5, ageH / RECENCY_HALF_LIFE_H), ageH };
}

/** Maturity / traction: log-scaled community engagement (points + 2·comments). */
export function maturityValue(points = 0, comments = 0) {
  const engagement = points + 2 * comments;
  // log10(1 + 500) ≈ 2.7 → an engagement of ~500 saturates the feature.
  return { value: clamp01(Math.log10(1 + engagement) / Math.log10(501)), engagement };
}

export function formatAge(ageH: number) {
  if (ageH < 1) return `${Math.max(1, Math.round(ageH * 60))}m ago`;
  if (ageH < 48) return `${Math.round(ageH)}h ago`;
  return `${Math.round(ageH / 24)}d ago`;
}

const PITCH_ANGLES: Record<SignalType, { service: ServiceLine; angle: string }> = {
  launch: {
    service: "Web Experiences",
    angle: "Fresh launch — the product works, now the first impression (landing page, demo, visuals) has to convert the traffic spike.",
  },
  funding: {
    service: "Brand Identity",
    angle: "New capital means scaling hiring, sales and fundraising narrative — a brand system that looks as credible as the round.",
  },
  hiring: {
    service: "Motion & Design Systems",
    angle: "They're hiring design/frontend talent — hayberdept can ship a design system now and de-risk the hire's first 90 days.",
  },
  rebrand: {
    service: "Brand Identity",
    angle: "A rebrand/redesign is in motion — offer identity, motion language and rollout support so it lands consistently.",
  },
  growth: {
    service: "Product Storytelling",
    angle: "Growing traction — sharpen the product story and visuals so the next wave of users and investors gets it in 5 seconds.",
  },
};

/** Score a raw signal. Deterministic for a given `now`. */
export function scoreSignal(raw: RawSignal, now: number = Date.now()): ScoredSignal {
  const corpus = `${raw.title}\n${raw.text}`;

  // 1) Trigger
  const trig = extractTrigger(corpus);
  const fTrigger = feature(
    "trigger",
    "Launch / Funding / Hiring / Rebrand Signal",
    trig.value,
    trig.evidence,
    trig.evidence.length
      ? `Strongest trigger "${trig.evidence[0]}" (${trig.type}); +0.1 per extra distinct trigger.`
      : "No explicit buying-intent trigger phrase found.",
  );

  // 2) Creative need
  const creativeHits = CREATIVE_TERMS.filter((c) => c.re.test(corpus));
  const creativeTerms = Array.from(new Set(creativeHits.map((c) => c.term)));
  const fCreative = feature(
    "creativeNeed",
    "Creative / Design Need Keywords",
    creativeTerms.length / 4,
    creativeTerms,
    `${creativeTerms.length} creative-need term(s) matched; 4+ terms saturates the feature.`,
  );

  // 3) Recency
  const rec = recencyValue(raw.createdAt, now);
  const fRecency = feature(
    "recency",
    "Recency Decay",
    rec.value,
    [formatAge(rec.ageH)],
    `0.5^(age / ${RECENCY_HALF_LIFE_H}h) — posted ${formatAge(rec.ageH)}.`,
  );

  // 4) Maturity
  const mat = maturityValue(raw.points, raw.comments);
  const fMaturity = feature(
    "maturity",
    "Company / Project Maturity & Traction",
    mat.value,
    [`${raw.points ?? 0} pts`, `${raw.comments ?? 0} comments`],
    `log10(1 + points + 2·comments) / log10(501); engagement = ${mat.engagement}.`,
  );

  // 5) Service fit
  const fitHits = Array.from(new Set(FIT_TERMS.filter((f) => f.re.test(corpus)).map((f) => f.term)));
  const fFit = feature(
    "serviceFit",
    "Agency Segment Fit",
    fitHits.length / 2,
    fitHits,
    `${fitHits.length} target-segment match(es) (SaaS, dev tools, AI, consumer, vertical, startup); 2+ saturates.`,
  );

  const features = [fTrigger, fCreative, fRecency, fMaturity, fFit];
  const score = Math.round(features.reduce((s, f) => s + f.contribution, 0));
  const tier: Tier = score >= 70 ? "hot" : score >= 50 ? "warm" : "cold";

  // Service: majority vote of creative terms, else the trigger type's default.
  const votes = new Map<ServiceLine, number>();
  creativeHits.forEach((c) => votes.set(c.service, (votes.get(c.service) ?? 0) + 1));
  const topVote = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
  const pitch = PITCH_ANGLES[trig.type];
  const recommendedService = topVote && topVote[1] >= 2 ? topVote[0] : pitch.service;

  const rationale = buildRationale(raw, trig.type, score, tier, features, recommendedService);

  return {
    ...raw,
    signalType: trig.type,
    score,
    tier,
    features,
    rationale,
    recommendedService,
    pitchAngle: pitch.angle,
  };
}

function buildRationale(
  raw: RawSignal,
  type: SignalType,
  score: number,
  tier: Tier,
  features: FeatureResult[],
  service: ServiceLine,
) {
  const ranked = [...features].sort((a, b) => b.contribution - a.contribution);
  const top = ranked.slice(0, 2);
  const weakest = ranked[ranked.length - 1];
  const tierWord = tier === "hot" ? "a high-priority" : tier === "warm" ? "a promising" : "a low-priority";
  const parts = [
    `${raw.company} is ${tierWord} lead (${score}/100) with a ${type} signal.`,
    `Biggest drivers: ${top.map((f) => `${f.label.toLowerCase()} (+${f.contribution})`).join(" and ")}.`,
  ];
  const t = features.find((f) => f.key === "creativeNeed");
  if (t && t.evidence.length) parts.push(`Creative-need cues: ${t.evidence.slice(0, 4).join(", ")}.`);
  parts.push(`Weakest factor: ${weakest.label.toLowerCase()} (+${weakest.contribution}/${weakest.weight}).`);
  parts.push(`Recommended hayberdept offer: ${service}.`);
  return parts.join(" ");
}

export function scoreAll(raws: RawSignal[], now: number = Date.now()) {
  return raws.map((r) => scoreSignal(r, now)).sort((a, b) => b.score - a.score);
}
