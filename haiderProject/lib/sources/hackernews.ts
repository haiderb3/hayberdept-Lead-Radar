// Hacker News ingestion via the free, keyless Algolia HN Search API.
// Docs: https://hn.algolia.com/api
// Server-side only (called from app/api/signals/route.ts).

import type { RawSignal } from "../types";

const API_BASE = "https://hn.algolia.com/api/v1";

interface AlgoliaHit {
  objectID: string;
  title?: string | null;
  story_title?: string | null;
  url?: string | null;
  story_url?: string | null;
  story_text?: string | null;
  comment_text?: string | null;
  author?: string;
  created_at: string;
  points?: number | null;
  num_comments?: number | null;
  story_id?: number | null;
}

export interface HNQuery {
  label: string;
  /** "search" = relevance-ranked, "search_by_date" = newest first. */
  endpoint?: "search" | "search_by_date";
  params: Record<string, string>;
  /** Optional precision filter applied after fetching (search is fuzzy). */
  keep?: (s: RawSignal) => boolean;
}

const daysAgo = (d: number) => Math.floor(Date.now() / 1000) - d * 24 * 3600;
const since = (d: number) => `created_at_i>${daysAgo(d)}`;

const FUNDING_RE = /(raises|raised|closes|secures)\s+\$?\d|\$\d+(\.\d+)?\s?(m|b|million|billion)\b|\bseed\b|\bseries [a-e]\b/i;
const REBRAND_RE = /\b(rebrand|redesign|new (brand|identity|logo|name)|renam)/i;
const DESIGN_ROLE_RE = /\b(designer|design engineer|ui\/?ux|front-?end|brand|motion)\b/i;

/** Static sensors: one Algolia query each. */
export function hnQueries(): HNQuery[] {
  return [
    {
      label: "HN · Launch HN",
      params: { query: '"Launch HN"', tags: "story", numericFilters: since(30), hitsPerPage: "15" },
      keep: (s) => /^launch hn/i.test(s.title),
    },
    { label: "HN · Show HN", params: { tags: "show_hn", numericFilters: `${since(5)},points>10`, hitsPerPage: "20" } },
    {
      label: "HN · Funding",
      params: { query: "raises", tags: "story", restrictSearchableAttributes: "title", numericFilters: since(30), hitsPerPage: "30" },
      keep: (s) => FUNDING_RE.test(s.title),
    },
    {
      label: "HN · Rebrand / Redesign",
      params: { query: "redesign", tags: "story", restrictSearchableAttributes: "title", numericFilters: since(45), hitsPerPage: "20" },
      keep: (s) => REBRAND_RE.test(s.title),
    },
  ];
}

/**
 * Hiring sensor: finds the latest monthly "Ask HN: Who is hiring?" thread
 * (posted by the `whoishiring` account) and pulls design/frontend job posts.
 */
export async function fetchHiring(timeoutMs = 4500): Promise<RawSignal[]> {
  const threads = await getJson<{ hits: AlgoliaHit[] }>(
    `${API_BASE}/search_by_date?${new URLSearchParams({ tags: "story,author_whoishiring", query: "hiring", hitsPerPage: "5" })}`,
    timeoutMs,
  );
  const thread = threads.hits.find((h) => /who is hiring/i.test(h.title ?? ""));
  if (!thread) return [];
  const label = "HN · Who is hiring (design/frontend)";
  const results = await Promise.all(
    ["designer", "frontend"].map((q) =>
      getJson<{ hits: AlgoliaHit[] }>(
        `${API_BASE}/search?${new URLSearchParams({ tags: `comment,story_${thread.objectID}`, query: q, hitsPerPage: "10" })}`,
        timeoutMs,
      ),
    ),
  );
  const seen = new Set<string>();
  return results
    .flatMap((r) => r.hits)
    .filter((h) => !seen.has(h.objectID) && seen.add(h.objectID))
    .map((h) => toSignal(h, label))
    .filter((s): s is RawSignal => s !== null && s.title.includes("|") && DESIGN_ROLE_RE.test(s.text))
    .map((s) => ({ ...s, text: `We're hiring: ${s.text}` }));
}

/** Decode the handful of HTML entities Algolia returns and strip tags. */
export function htmlToText(html: string): string {
  return html
    .replace(/<p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x2F;/g, "/")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/** Guess an organization name from an HN title or a hiring comment. */
export function guessCompany(title: string, text: string, author?: string): string {
  const launch = title.match(/^(?:Launch|Show) HN:\s*([^–—\-:(|,]+)/i);
  if (launch) {
    const name = launch[1].trim();
    // Sentence-like titles ("I built a …") are not names: use the poster's handle.
    if (name.split(/\s+/).length > 3 || /^(i|we|my|our|a|an|the)\b/i.test(name)) return author ? `@${author}` : name.slice(0, 40);
    return name.slice(0, 40);
  }
  const pipe = text.match(/^([^|\n]{2,40})\s*\|/); // "Acme | Senior Designer | Remote"
  if (pipe) return pipe[1].trim();
  const raises = title.match(/^([A-Z][\w.&' -]{1,40}?)\s+(raises|closes|secures|is hiring|rebrands|launches)/);
  if (raises) return raises[1].trim();
  return title.split(/[–—:|(]/)[0].trim().slice(0, 40) || "Unknown";
}

function toSignal(hit: AlgoliaHit, label: string): RawSignal | null {
  const isComment = Boolean(hit.comment_text);
  const text = htmlToText(hit.comment_text || hit.story_text || "");
  const title = isComment
    ? `${text.split("\n")[0].slice(0, 110)}${text.length > 110 ? "…" : ""}`
    : hit.title || hit.story_title || "";
  if (!title) return null;
  const discussionUrl = `https://news.ycombinator.com/item?id=${hit.objectID}`;
  return {
    id: `hn-${hit.objectID}`,
    source: "hackernews",
    sourceLabel: label,
    title,
    text: (text || title).slice(0, 1200),
    url: (!isComment && hit.url) || discussionUrl,
    discussionUrl,
    author: hit.author,
    createdAt: hit.created_at,
    points: hit.points ?? 0,
    comments: hit.num_comments ?? 0,
    company: guessCompany(isComment ? "" : title, text, hit.author),
  };
}

/** GET JSON with a hard timeout so serverless functions never hang. */
async function getJson<T>(url: string, timeoutMs: number): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      headers: { Accept: "application/json", "User-Agent": "hayberdept-radar/1.0 (student project)" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    if ((err as Error).name === "AbortError") throw new Error(`timeout after ${timeoutMs}ms`);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Run one static sensor query. */
export async function fetchHN(q: HNQuery, timeoutMs = 4500): Promise<RawSignal[]> {
  const url = `${API_BASE}/${q.endpoint ?? "search_by_date"}?${new URLSearchParams(q.params).toString()}`;
  const json = await getJson<{ hits?: AlgoliaHit[] }>(url, timeoutMs);
  const signals = (json.hits ?? []).map((h) => toSignal(h, q.label)).filter((s): s is RawSignal => s !== null);
  return q.keep ? signals.filter(q.keep) : signals;
}
