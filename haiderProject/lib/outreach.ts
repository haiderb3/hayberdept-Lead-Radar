// Deterministic, grounded outreach synthesis (no API key needed).
// Every draft cites the exact signal that triggered it, so a human reviewer can
// verify the claim before sending (human-in-the-loop).

import { formatAge } from "./scoring";
import type { Channel, ScoredSignal, SignalType, Tone } from "./types";

export const AGENCY = {
  name: "hayberdept",
  services: ["brand identity", "motion & design systems", "web experiences", "product storytelling"],
  signoff: "— The hayberdept team",
};

const HOOKS: Record<SignalType, (c: string) => string> = {
  launch: (c) => `Congrats on launching ${c}.`,
  funding: (c) => `Congrats to the ${c} team on the new round.`,
  hiring: (c) => `Saw that ${c} is hiring for design/frontend.`,
  rebrand: (c) => `Noticed ${c} is in the middle of a rebrand.`,
  growth: (c) => `${c}'s recent traction caught our eye.`,
};

const OFFERS: Record<SignalType, string> = {
  launch: "a launch-grade landing page and product visuals that turn this week's attention into signups",
  funding: "a brand system that looks as credible as the round — identity, deck and site in one sprint",
  hiring: "a ready-to-use design system and motion language, so your new hire inherits foundations instead of a blank Figma file",
  rebrand: "identity, motion and rollout support so the new brand lands consistently across product, site and socials",
  growth: "a sharper product story and visuals so new users and investors get it in five seconds",
};

const AUDIT_POINTS: Record<SignalType, string[]> = {
  launch: ["first-screen clarity: can a visitor say what you do in 5s?", "visual consistency between product UI and site", "demo / motion moments that show the product working"],
  funding: ["whether the brand still matches the company you're becoming", "deck → site → product consistency", "hiring page as a recruiting asset"],
  hiring: ["design debt the new hire will inherit", "component + token coverage", "motion and interaction guidelines"],
  rebrand: ["rollout gaps between old and new identity", "type and color system scalability", "motion language for the new brand"],
  growth: ["positioning clarity for the next audience segment", "onboarding visuals and empty states", "story-led homepage structure"],
};

/** Trim to a limit at a word boundary. */
function clip(text: string, limit: number) {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

function shortTitle(s: ScoredSignal) {
  const t = s.title.replace(/\s+/g, " ").trim();
  return t.length > 90 ? `${t.slice(0, 87)}…` : t;
}

function citation(s: ScoredSignal, now: number) {
  const age = formatAge(Math.max(0, (now - new Date(s.createdAt).getTime()) / 36e5));
  const where = s.source === "hackernews" ? "on Hacker News" : s.source === "simulated" ? "(simulated signal)" : "(sample lead)";
  return `"${shortTitle(s)}" ${where}, ${age}`;
}

export function localDraft(
  s: ScoredSignal,
  tone: Tone,
  channel: Channel,
  now: number = Date.now(),
): { subject?: string; draft: string } {
  const c = s.company;
  const hook = HOOKS[s.signalType](c);
  const offer = OFFERS[s.signalType];
  const cite = citation(s, now);
  const cues = s.features.find((f) => f.key === "creativeNeed")?.evidence.slice(0, 3) ?? [];
  const cueLine = cues.length ? ` (you mentioned ${cues.join(", ")})` : "";
  const audit = AUDIT_POINTS[s.signalType];

  // X DMs: purpose-written short versions (no mid-sentence truncation).
  if (channel === "x") {
    const svc = s.recommendedService.toLowerCase();
    const x: Record<Tone, string> = {
      sharp: `${hook} ${AGENCY.name} is a studio for ${svc}. Happy to help with what's next — open to a 15-min call?`,
      founder: `Hey! ${hook} We're a small studio (${AGENCY.name}) helping founders make the brand catch up with the product. Up for a quick chat?`,
      audit: `${hook} We noted 3 quick creative wins for ${c} (${audit[0].split(":")[0]}, and more). Want them? — ${AGENCY.name}`,
    };
    return { draft: clip(x[tone], 280) };
  }

  // LinkedIn DMs
  if (channel === "linkedin") {
    let dm: string;
    if (tone === "sharp") {
      dm = `${hook} We're ${AGENCY.name}, a small studio for ${s.recommendedService.toLowerCase()}. We could help with ${offer}. Open to a 15-min call?`;
    } else if (tone === "founder") {
      dm = `Hey — ${hook} Building in public is hard, and the brand side always lags the product. At ${AGENCY.name} we help teams like yours with ${offer}. Happy to share what's worked for others, no pitch deck.`;
    } else {
      dm = `${hook} Based on ${cite}, we jotted down 3 quick wins: ${audit[0].split(":")[0]}, ${audit[1]}, and ${audit[2]}. Want me to send the notes? (${AGENCY.name})`;
    }
    return { draft: clip(dm, 600) };
  }

  // Email
  if (tone === "sharp") {
    return {
      subject: `${c} × ${AGENCY.name}: ${s.recommendedService}`,
      draft: [
        `Hi ${c} team,`,
        ``,
        `${hook} Spotted via ${cite}${cueLine}.`,
        ``,
        `${AGENCY.name} is a creative studio focused on ${AGENCY.services.join(", ")}. For where you are right now, we'd propose ${offer}.`,
        ``,
        `Worth a 15-minute call next week?`,
        ``,
        AGENCY.signoff,
      ].join("\n"),
    };
  }
  if (tone === "founder") {
    return {
      subject: `From one small team to another — ${c}`,
      draft: [
        `Hi there,`,
        ``,
        `${hook} I read ${cite} and it resonated — we're a small, founder-led studio ourselves, so we know how the brand and site end up as "next sprint" forever.`,
        ``,
        `${s.pitchAngle}`,
        ``,
        `At ${AGENCY.name} we'd love to help with ${offer}. No big retainer to start: one focused sprint, shipped work, then you decide.`,
        ``,
        `If it's useful, I can send two or three examples from teams at a similar stage.`,
        ``,
        `Cheers,`,
        AGENCY.signoff,
      ].join("\n"),
    };
  }
  return {
    subject: `3 creative quick wins for ${c} (free audit)`,
    draft: [
      `Hi ${c} team,`,
      ``,
      `${hook} Based on ${cite}${cueLine}, we ran a quick creative audit. Three things we'd look at first:`,
      ``,
      ...audit.map((a, i) => `  ${i + 1}. ${a.charAt(0).toUpperCase()}${a.slice(1)}`),
      ``,
      `${AGENCY.name} specialises in ${s.recommendedService.toLowerCase()}, and we'd suggest ${offer}.`,
      ``,
      `Want the full annotated audit? Reply "audit" and we'll send it over, free.`,
      ``,
      AGENCY.signoff,
    ].join("\n"),
  };
}

/** Prompt used for the optional LLM engine (also shown in the Methodology tab). */
export function buildPrompt(s: ScoredSignal, tone: Tone, channel: Channel) {
  const toneGuide: Record<Tone, string> = {
    sharp: "Sharp & concise: 80-120 words, confident, no fluff.",
    founder: "Founder-to-founder: warm, peer-level, empathetic, 120-170 words.",
    audit: "Creative audit hook: open with 3 specific numbered observations or quick wins, then the offer.",
  };
  const channelGuide: Record<Channel, string> = {
    email: "A cold email. First line must be 'Subject: <subject>' then a blank line then the body.",
    linkedin: "A LinkedIn DM, max 600 characters, no subject line.",
    x: "An X/Twitter DM, max 280 characters, no subject line.",
  };
  const features = s.features.map((f) => `- ${f.label}: ${f.contribution}/${f.weight} (${f.evidence.join(", ") || "none"})`).join("\n");
  return `You write outreach for ${AGENCY.name}, a creative agency specialising in ${AGENCY.services.join(", ")}.

Write ONE outreach message to ${s.company}.
GROUNDING RULES: Only reference facts in the SIGNAL below. Do not invent metrics, names, investors or quotes. Mention the specific signal (what happened) naturally. Recommend: ${s.recommendedService}.

SIGNAL
- Source: ${s.sourceLabel} (${s.url})
- Posted: ${s.createdAt}
- Title: ${s.title}
- Text: ${s.text.slice(0, 700)}
- Detected signal type: ${s.signalType}
- Pitch angle: ${s.pitchAngle}
- Lead score: ${s.score}/100
${features}

FORMAT: ${channelGuide[channel]}
TONE: ${toneGuide[tone]}
Sign off as "The ${AGENCY.name} team". Output only the message, no commentary.`;
}
