type Msg = { role: "system" | "user"; content: string };

const PROVIDERS = {
  groq: {
    url: "https://api.groq.com/openai/v1/chat/completions",
    key: () => process.env.GROQ_API_KEY,
    model: "llama-3.3-70b-versatile",
  },
  mistral: {
    url: "https://api.mistral.ai/v1/chat/completions",
    key: () => process.env.MISTRAL_API_KEY,
    model: "mistral-large-latest",
  },
} as const;

export function activeProvider() {
  const want = (process.env.LLM_PROVIDER || "").toLowerCase();
  if (want === "mistral" && PROVIDERS.mistral.key()) return "mistral" as const;
  if (want === "groq" && PROVIDERS.groq.key()) return "groq" as const;
  if (PROVIDERS.groq.key()) return "groq" as const;
  if (PROVIDERS.mistral.key()) return "mistral" as const;
  return null;
}

/**
 * Returns the model's text, or null if no key is set, the call fails, or it takes too long.
 * A null return means the caller uses its deterministic fallback. The demo never hangs on this.
 */
export async function complete(messages: Msg[], maxTokens = 420): Promise<string | null> {
  const name = activeProvider();
  if (!name) return null;
  const p = PROVIDERS[name];
  const model = process.env.LLM_MODEL || p.model;

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(p.url, {
      method: "POST",
      signal: ctl.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key()}` },
      body: JSON.stringify({ model, messages, temperature: 0.25, max_tokens: maxTokens }),
    });
    if (!res.ok) {
      console.error("[saathi] llm", name, res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content;
    return typeof text === "string" && text.trim() ? text.trim() : null;
  } catch (e) {
    console.error("[saathi] llm call failed:", (e as Error).message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const GUARD = `You are Saathi, an AI business partner built into the Paytm for Business app, talking to a small shop owner in India.

ABSOLUTE RULES
- You may only use numbers that appear in the FACTS json. Never invent, estimate, round differently, or extrapolate a number.
- If the facts do not answer the question, say so plainly and offer the closest thing the facts do cover.
- Never mention inventory, stock levels, SKUs or product names. You can only see payment data.
- Plain words. No jargon, no markdown headings, no bullet symbols, no emoji.
- Short sentences. A shop owner reads this between customers.
- Always end with one concrete next step the owner can do this week.`;
