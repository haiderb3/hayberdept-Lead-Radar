# HAYBERDEPT RADAR

**AI-powered Live Lead Discovery & Outreach Pipeline** for **hayberdept**, a creative agency for brand identity, motion & design systems, web experiences and product storytelling.

Built for an *Intro to AI* course. It runs a small, inspectable AI agent:

```
Signal Ingestion → Feature Extraction → Intent Scoring → Grounded Outreach Generation → Human-in-the-Loop Review
```

## Features

| Area | What it does |
|---|---|
| **Live signals** | 5 keyless sensors run on the [Hacker News Algolia API](https://hn.algolia.com/api): Launch HN, Show HN, Funding, Rebrand/Redesign, and design/frontend posts from the monthly *Who is hiring?* thread. Each signal shows its source, timestamp, raw trigger text and a link to the original. |
| **Resilience** | Each sensor has a 4.5s timeout. If live data is thin, the radar mixes in or switches to clearly-labelled curated sample leads. A status badge shows **LIVE / PARTIAL / FALLBACK**. If the API route itself is unreachable, the browser scores the fallback leads locally. |
| **Simulate live signal** | Injects a realistic, labelled demo signal. Useful in a live presentation. |
| **Explainable scoring** | `score = Σ valueᵢ × weightᵢ` (weights sum to 100): Trigger 30 · Creative need 25 · Recency decay 20 · Maturity 15 · Segment fit 10. Every feature shows its value, formula and matched evidence, plus a human-readable rationale. |
| **Outreach studio** | Cold email, LinkedIn DM or X DM in 3 tones (*Sharp & Concise*, *Founder-to-Founder*, *Creative Audit Hook*). Drafts are editable, copy in one click, and always cite the detected signal. |
| **Optional LLM** | Set `GEMINI_API_KEY` or `OPENAI_API_KEY` on the server for LLM-written drafts. Without a key, or if the LLM errors or times out (9s), a deterministic template engine is used. Keys never reach the browser. |
| **Pipeline** | New Signal → Qualified → Outreach Drafted → Sent / Replied, with drag-and-drop or arrows. Saved in `localStorage`. |
| **Export** | Qualified leads as JSON/CSV, and the current filtered feed as CSV. |
| **UI** | Dark obsidian / light studio theme toggle (or `?theme=light`), KPI cards, search and filters, radar scope, slide-over inspection drawer. |

## Tech stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS · no database · no required API keys.

```
app/
  api/signals/route.ts    # live ingestion + scoring (server)
  api/outreach/route.ts   # grounded draft generation (server, optional LLM)
  api/health/route.ts     # reports which engine is active (never the key)
  layout.tsx, page.tsx, globals.css
components/               # Dashboard, SignalFeed, LeadDrawer, ScoreBreakdown, OutreachComposer, PipelineBoard, RadarScope, Methodology
lib/
  scoring.ts              # the explainable AI scoring model (pure functions)
  outreach.ts             # template engine + LLM prompt builder
  llm.ts                  # Gemini / OpenAI calls (server-only)
  sources/hackernews.ts   # HN Algolia sensors
  fallback-leads.ts       # curated + simulated demo signals (fictional companies)
```

---

## 1. Run locally

Requirements: Node.js 18.18+ (20 LTS recommended) and npm.

```bash
cd haiderProject
npm install
npm run dev
```

Open http://localhost:3000.

Optional, to use an LLM for drafts:

```bash
cp .env.example .env.local
# then put your key in .env.local, e.g. GEMINI_API_KEY=...
# restart `npm run dev`
```

Check that a production build passes (this is what Vercel runs):

```bash
npm run build && npm start
```

> **If `npm install` fails with `EACCES: permission denied … ~/.npm/_cacache`**, your npm cache has root-owned files. Fix it once with:
> `sudo chown -R $(id -u):$(id -g) ~/.npm`

## 2. Push to GitHub

1. Create an **empty** repository on https://github.com/new (for example `hayberdept-radar`). Do **not** add a README, .gitignore or license there.
2. In the project folder:

```bash
git init
git add .
git commit -m "Initial commit: HAYBERDEPT RADAR"
git branch -M main
git remote add origin https://github.com/<your-username>/hayberdept-radar.git
git push -u origin main
```

If GitHub asks for a password, use a **Personal Access Token** (GitHub → Settings → Developer settings → Personal access tokens) or sign in with GitHub Desktop.

`.env.local`, `node_modules` and `.next` are already in `.gitignore`, so no secrets are pushed.

## 3. Deploy to Vercel

### Option A: Import from GitHub (easiest)

1. Go to https://vercel.com/new and sign in with GitHub.
2. Click **Import** next to your `hayberdept-radar` repo.
3. Vercel auto-detects **Next.js**. Leave the build settings at their defaults.
4. *(Optional)* Under **Environment Variables** add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) or `OPENAI_API_KEY`.
5. Click **Deploy**. It takes about 1–2 minutes.
6. Every later `git push` to `main` redeploys automatically.

### Option B: Vercel CLI

```bash
npm i -g vercel
vercel login
vercel            # first deploy, creates a preview URL and links the project
vercel --prod     # production deploy
# optional key:
vercel env add GEMINI_API_KEY production
vercel --prod     # redeploy so the new variable is picked up
```

### Verify the live URL

- `https://<your-app>.vercel.app/` shows the dashboard. The status badge should say **LIVE · Public API**.
- `https://<your-app>.vercel.app/api/health` returns `{"ok":true,"llm":"local"}`, or `"gemini"` / `"openai"` if a key is set.
- `https://<your-app>.vercel.app/api/signals` returns JSON with `mode`, `sources` and scored `signals`.
- Click **⚡ Simulate live signal**, then **Inspect**, then **Generate grounded draft**, then **Save draft**, and check the **Pipeline** tab.
- In **Sensor status**, click **Test fallback mode** to show the resilience path.

## Demo script (2 minutes)

1. **Radar:** "These are real posts from the last few weeks on Hacker News, scored for buying intent."
2. Open the top lead and walk through the **score breakdown** (hover each bar for its formula and evidence) and the **AI rationale**.
3. Generate a **Creative Audit Hook** email and point out that it cites the exact signal.
4. Save it, then move the lead across the **Pipeline**. Export the qualified leads as CSV.
5. **AI Methodology** tab: the five-step agent, the weight table, limitations and responsible use.
6. Resilience: press **Test fallback mode**, then **Simulate live signal**.

## Responsible-use notes

Only public posts are used, and no personal data is scraped or stored on a server. Curated and simulated leads are fictional and labelled as such. Nothing is sent automatically: a human reviews and sends every message.
