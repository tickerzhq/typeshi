// Model access with a hard budget in code. Two modes:
//   dry  : no network, no spend, returns "" (every result is marked mode:"dry" and never published)
//   live : needs --live AND a key in the environment (AI_GATEWAY_API_KEY first, then ANTHROPIC_API_KEY)
// A call that could push spend past the budget is refused before it is sent. Keys are never printed.
import { lexTokens } from "./common.mjs";

// USD per million tokens. Unknown models use a deliberately high default so the cap errs early.
// Override with BENCH_PRICE_IN and BENCH_PRICE_OUT once the real price is known.
const DEFAULT_PRICE = { in: 15, out: 75 };
const price = () => ({
  in: Number(process.env.BENCH_PRICE_IN ?? DEFAULT_PRICE.in),
  out: Number(process.env.BENCH_PRICE_OUT ?? DEFAULT_PRICE.out),
});

export class BudgetExceeded extends Error {}

export function keyStatus() {
  if (process.env.AI_GATEWAY_API_KEY) return { provider: "gateway", have: true };
  if (process.env.ANTHROPIC_API_KEY) return { provider: "anthropic", have: true };
  return { provider: null, have: false, needs: "AI_GATEWAY_API_KEY (Vercel AI Gateway) or ANTHROPIC_API_KEY" };
}

export function createClient({ live = false, budgetUsd = 1, model, maxTokens = 1500 } = {}) {
  const ks = keyStatus();
  const isLive = live && ks.have;
  const id = model ?? process.env.BENCH_MODEL ?? (ks.provider === "gateway" ? "anthropic/claude-haiku-5-5" : "claude-haiku-5-5");
  const state = { mode: isLive ? "live" : "dry", model: isLive ? id : "none", provider: isLive ? ks.provider : null, budgetUsd, spentUsd: 0, calls: 0, inTokens: 0, outTokens: 0 };
  if (live && !ks.have) state.note = `--live ignored: set ${ks.needs}`;
  const p = price();

  async function complete(prompt, { system = "" } = {}) {
    if (!isLive) return { text: "", dry: true, tin: 0, tout: 0 };
    const worst = (lexTokens(system + prompt) * 1.5 * p.in + maxTokens * p.out) / 1e6;
    if (state.spentUsd + worst > budgetUsd) {
      throw new BudgetExceeded(`budget $${budgetUsd} would be exceeded after $${state.spentUsd.toFixed(4)} spent`);
    }
    let res;
    try {
      if (ks.provider === "gateway") {
        const messages = [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: prompt }];
        res = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${process.env.AI_GATEWAY_API_KEY}` },
          body: JSON.stringify({ model: id, messages, max_tokens: maxTokens, temperature: 0 }),
        });
      } else {
        res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
          body: JSON.stringify({ model: id, system, messages: [{ role: "user", content: prompt }], max_tokens: maxTokens, temperature: 0 }),
        });
      }
    } catch (e) {
      throw new Error(`model call failed: ${String(e.message).replaceAll(/\S{24,}/g, "<redacted>")}`);
    }
    if (!res.ok) throw new Error(`model call failed: HTTP ${res.status}`);
    const j = await res.json();
    const text = ks.provider === "gateway" ? (j.choices?.[0]?.message?.content ?? "") : (j.content ?? []).map((c) => c.text ?? "").join("");
    const u = j.usage ?? {};
    const tin = u.prompt_tokens ?? u.input_tokens ?? lexTokens(system + prompt);
    const tout = u.completion_tokens ?? u.output_tokens ?? lexTokens(text);
    state.calls++;
    state.inTokens += tin;
    state.outTokens += tout;
    state.spentUsd += (tin * p.in + tout * p.out) / 1e6;
    return { text, tin, tout };
  }
  return { complete, state };
}

/** Pull the first fenced block out of a reply, or the whole reply. */
export const codeOf = (t) => (/```[\w-]*\n([\s\S]*?)```/.exec(t)?.[1] ?? t).trim() + "\n";
