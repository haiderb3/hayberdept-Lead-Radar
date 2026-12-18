// Optional server-side LLM engines. Keys are read from process.env on the
// server only and never sent to the browser.
import "server-only";

export type LlmEngine = "gemini" | "openai";

export function configuredEngine(): LlmEngine | null {
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.OPENAI_API_KEY) return "openai";
  return null;
}

async function postJson(url: string, body: unknown, headers: Record<string, string>, timeoutMs: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      // Never echo the response body: it could contain request details.
      throw new Error(`provider returned HTTP ${res.status}`);
    }
    return (await res.json()) as unknown;
  } catch (err) {
    if ((err as Error).name === "AbortError") throw new Error(`timed out after ${timeoutMs}ms`);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateWithLlm(engine: LlmEngine, prompt: string, timeoutMs = 9000): Promise<string> {
  if (engine === "gemini") {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const json = (await postJson(
      url,
      { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.7, maxOutputTokens: 700 } },
      { "x-goog-api-key": process.env.GEMINI_API_KEY as string },
      timeoutMs,
    )) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
    if (!text) throw new Error("empty response");
    return text;
  }

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const json = (await postJson(
    "https://api.openai.com/v1/chat/completions",
    { model, temperature: 0.7, max_tokens: 600, messages: [{ role: "user", content: prompt }] },
    { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    timeoutMs,
  )) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("empty response");
  return text;
}
