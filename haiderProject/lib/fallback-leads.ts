// Curated sample leads used when live APIs are unavailable (rate limit, timeout,
// network) and for the "Simulate Live Signal" control.
// All companies here are FICTIONAL demo examples. Their links point to real,
// working Hacker News searches for the same kind of signal, so nothing is broken.

import type { RawSignal } from "./types";

const hnSearch = (q: string) => `https://hn.algolia.com/?dateRange=pastWeek&sort=byDate&type=story&query=${encodeURIComponent(q)}`;

interface Seed {
  company: string;
  title: string;
  text: string;
  query: string;
  hoursAgo: number;
  points: number;
  comments: number;
}

const SEEDS: Seed[] = [
  {
    company: "Loomwise",
    title: "Launch HN: Loomwise (YC W26) – AI meeting notes for design teams",
    text: "We just launched our public beta. The product works, but our landing page and brand are still a two-weekend Figma job. Looking for feedback on onboarding and positioning.",
    query: "Launch HN",
    hoursAgo: 3,
    points: 142,
    comments: 61,
  },
  {
    company: "Parcelwave",
    title: "Parcelwave raises $12M Series A to rebuild last-mile logistics APIs",
    text: "The B2B platform will use the round to grow the team, ship a new developer portal and website, and refresh its brand ahead of a European launch.",
    query: "Series A",
    hoursAgo: 9,
    points: 88,
    comments: 23,
  },
  {
    company: "Northbeam Labs",
    title: "Northbeam Labs is hiring a Founding Product Designer (remote)",
    text: "Seed-stage AI startup hiring a founding product designer to own our design system, UI/UX and motion language across web app and marketing site. React/Next.js frontend.",
    query: "hiring product designer",
    hoursAgo: 20,
    points: 34,
    comments: 12,
  },
  {
    company: "Tidepool Audio",
    title: "Show HN: Tidepool – open-source audio plugin SDK (2.0, 15k stars)",
    text: "Open-source SDK grew 4x this year. Docs site and visual identity have not kept up; we would love help with storytelling for the 2.0 release.",
    query: "Show HN",
    hoursAgo: 30,
    points: 211,
    comments: 74,
  },
  {
    company: "Quillcrest",
    title: "Quillcrest is rebranding: new name, new identity, same team",
    text: "After two years as 'DocDraft' we are renaming to Quillcrest. New logo, typography and website rolling out next month for our legal-tech SaaS.",
    query: "rebrand",
    hoursAgo: 48,
    points: 57,
    comments: 40,
  },
  {
    company: "Fernway Health",
    title: "Fernway Health closes $4M seed round for at-home physio app",
    text: "Consumer health startup backed by top angels. Hiring a frontend engineer and looking to improve conversion of the signup flow before the iOS launch.",
    query: "seed round",
    hoursAgo: 70,
    points: 45,
    comments: 9,
  },
  {
    company: "Gridlight",
    title: "Show HN: Gridlight – a CLI that turns logs into dashboards",
    text: "Weekend project that hit 3k users. It's just me; the website is a README for now.",
    query: "Show HN CLI",
    hoursAgo: 110,
    points: 64,
    comments: 18,
  },
  {
    company: "Saltmarsh Robotics",
    title: "Saltmarsh Robotics – quarterly engineering update",
    text: "Updates on our firmware pipeline, test coverage and hardware supply chain.",
    query: "robotics",
    hoursAgo: 160,
    points: 12,
    comments: 2,
  },
];

export function curatedLeads(now: number = Date.now()): RawSignal[] {
  return SEEDS.map((s, i) => ({
    id: `curated-${i}-${s.company.toLowerCase().replace(/\W+/g, "-")}`,
    source: "curated",
    sourceLabel: "Curated sample (fictional)",
    title: s.title,
    text: s.text,
    url: hnSearch(s.query),
    company: s.company,
    author: "radar-sample",
    createdAt: new Date(now - s.hoursAgo * 36e5).toISOString(),
    points: s.points,
    comments: s.comments,
  }));
}

// ---- Simulated live signals --------------------------------------------------

const SIM_COMPANIES = ["Orbitly", "Kelpstack", "Brightmoor", "Vanta Loop", "Cobaltine", "Meadowbase", "Prismfield", "Halyard AI", "Sundial Pay", "Rookery"];
const SIM_TEMPLATES: { title: (c: string) => string; text: string; query: string }[] = [
  {
    title: (c) => `Launch HN: ${c} – the AI agent workspace for small teams`,
    text: "We launched today after 8 months in private beta. Our website and onboarding were built in a hurry; brand and motion are next on the list.",
    query: "Launch HN",
  },
  {
    title: (c) => `${c} raises $8M seed round led by top-tier fund`,
    text: "The SaaS startup will expand go-to-market, refresh its brand identity and rebuild its marketing site.",
    query: "seed round",
  },
  {
    title: (c) => `${c} is hiring a Senior Brand Designer and a Design Engineer`,
    text: "Fast-growing devtools platform hiring to build our design system, UI kit and product storytelling. Next.js frontend.",
    query: "hiring designer",
  },
  {
    title: (c) => `${c} unveils redesign and new visual identity`,
    text: "A complete rebrand of the consumer app: new logo, typography, animation language and landing page.",
    query: "redesign",
  },
];

let simCounter = 0;

/** Create one realistic, clearly-labelled simulated signal. */
export function simulateSignal(now: number = Date.now()): RawSignal {
  simCounter += 1;
  const seed = Math.floor(now / 1000) + simCounter;
  const company = SIM_COMPANIES[seed % SIM_COMPANIES.length];
  const tpl = SIM_TEMPLATES[(seed * 7) % SIM_TEMPLATES.length];
  return {
    id: `sim-${now}-${simCounter}`,
    source: "simulated",
    sourceLabel: "Simulated live signal (demo)",
    title: tpl.title(company),
    text: tpl.text,
    url: hnSearch(tpl.query),
    company,
    author: "radar-simulator",
    createdAt: new Date(now - (seed % 50) * 60_000).toISOString(),
    points: 20 + ((seed * 13) % 180),
    comments: 3 + ((seed * 5) % 60),
  };
}
