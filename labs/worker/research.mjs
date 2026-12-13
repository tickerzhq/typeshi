// The public GET handler can only read. Only the timer can invoke the model or write.
const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const origin = "https://labs.tickerz.com";
const key = "results-v1";
const options = [
  "0123",
  "0132",
  "0213",
  "0231",
  "0312",
  "0321",
  "1023",
  "1032",
  "1203",
  "1230",
  "1302",
  "1320",
  "2013",
  "2031",
  "2103",
  "2130",
  "2301",
  "2310",
  "3012",
  "3021",
  "3102",
  "3120",
  "3201",
  "3210",
];
const strategies = ["original", "fresh", "direct", "model"];

async function get(path) {
  const response = await fetch(origin + path, {
    headers: { "User-Agent": "tickerz-agent/labs (+https://labs.tickerz.com/methods)" },
  });
  if (!response.ok) throw Error("Labs returned " + response.status);
  return response.json();
}

export async function propose(ai, { examples, original }) {
  const pairs = examples.map(([a, b]) => a + "->" + b).join(", ");
  const prompt =
    "Translate 4 signals. Old code " +
    original +
    ". Today's example pairs (input->output): " +
    pairs +
    ". Give a new code that matches as many pairs as possible. Digit at position i is output for input i (zero indexed). Use digits 0 1 2 3 exactly once each. Return the four-digit code.";
  try {
    const output = await ai.run(model, {
      messages: [{ role: "user", content: prompt }],
      max_tokens: 16,
      temperature: 0,
      response_format: {
        type: "json_schema",
        json_schema: {
          type: "object",
          properties: { code: { type: "string", enum: options } },
          required: ["code"],
        },
      },
    });
    const value = output.response ?? output.choices?.[0]?.message?.content;
    const code = (typeof value === "string" ? JSON.parse(value) : value)?.code;
    if (options.includes(code)) return code;
  } catch {
    /* A missed model turn must never become a synthetic model result. */
  }
  return null;
}

export function choose(state, challenge, code) {
  const conflicts = challenge.examples.filter(([a, b]) => Number(challenge.original[a]) !== b).length;
  const stats = state.history[conflicts] ?? {};
  const average = (k) => (stats[k]?.n ? stats[k].hits / stats[k].n : -1);
  // Use only earlier rounds. Break ties in favor of the fresh fit.
  const picked = strategies.reduce((a, b) => ((b !== "model" || code) && average(b) > average(a) ? b : a), "fresh");
  return { conflicts, picked };
}

export function record(state, task, code, decision, score, at) {
  const { conflicts, picked } = decision;
  const stats = (state.history[conflicts] ??= {});
  const hits = {
    original: score.originalHits,
    fresh: score.freshHits,
    direct: score.route.baseline,
    model: code ? score.route.hits : null,
  };
  for (const k of strategies) {
    if (hits[k] === null) continue;
    const tally = (stats[k] ??= { n: 0, hits: 0 });
    tally.n++;
    tally.hits += hits[k];
  }
  const row = {
    at,
    model,
    seed: task.seed,
    examples: task.examples,
    original: task.original,
    fresh: score.fresh,
    code,
    switched: score.switched,
    conflicts,
    picked,
    hits: { ...hits, learned: hits[picked] },
    total: score.route.total,
  };
  state.count++;
  state.model = model;
  state.recent = [row, ...state.recent].slice(0, 48);
  return state;
}

const designer = "@cf/ibm-granite/granite-4.0-h-micro";
const schema = {
  type: "object",
  properties: {
    law: { type: "integer", minimum: 0, maximum: 255 },
    goal: { type: "integer", minimum: 0, maximum: 255 },
    symbols: { type: "integer", enum: [1, 2, 4, 8] },
    treatment: { type: "string", pattern: "^[LCABRE]{1,5}$" },
    predict: { type: "string", enum: ["up", "down", "tie"] },
    ops: { type: "string", pattern: "^[&|^]{1,4}$" },
  },
  required: ["law", "goal", "symbols", "treatment", "predict", "ops"],
};
const instruction =
  "Design a new controlled experiment for two agents learning a binary task. You choose a cellular automaton law and goal (both bytes), number of symbols, and a sequence of interventions on the second agent's received bits (swap left and right L, invert center C, invert left A, invert right B, rotate R, erase left E). Predict if test accuracy rises, falls or ties vs unmodified. Invent a short sequence of bit operations for a compiler to try (AND &, OR |, XOR ^). Try something novel. Respond in JSON.";

function usable(d) {
  return (
    d &&
    [d.law, d.goal].every((n) => Number.isInteger(n) && n >= 0 && n <= 255) &&
    [1, 2, 4, 8].includes(d.symbols) &&
    typeof d.treatment === "string" &&
    /^[LCABRE]{1,5}$/.test(d.treatment) &&
    ["up", "down", "tie"].includes(d.predict) &&
    typeof d.ops === "string" &&
    /^[&|^]{1,4}$/.test(d.ops)
  );
}

// Reserve before inference, including errors. The cap is local to this
// experiment. Cloudflare's free allocation is shared with any other workers.
export function reserve(state, time, units) {
  const day = Math.floor(time / 86400000);
  if (!state.budget || state.budget.day < day) state.budget = { day, reserved: 0 };
  if (state.budget.day !== day || state.budget.reserved + units > 8000) return false;
  state.budget.reserved += units;
  return true;
}

export async function invent(ai, seed, past) {
  const last = past[0];
  const feedback = last
    ? "Previous " +
      JSON.stringify(last.design) +
      " got " +
      last.control +
      " before, " +
      last.treated +
      " after, " +
      last.adopted +
      " shorter programs. Change the experiment based on this evidence."
    : "";
  const repeated = (d) =>
    past.some((r) => ["law", "goal", "symbols", "treatment"].every((k) => r.design[k] === d[k]));
  if (ai)
    try {
      const raw = await ai.run(designer, {
        messages: [{ role: "user", content: instruction + " " + feedback + " Trial " + seed }],
        temperature: 0.85,
        max_tokens: 90,
        response_format: { type: "json_schema", json_schema: schema },
      });
      const value = raw.response ?? raw.choices?.[0]?.message?.content;
      const parsed = typeof value === "string" ? JSON.parse(value) : value;
      if (usable(parsed) && !repeated(parsed)) {
        const { law, goal, symbols, treatment, predict, ops } = parsed;
        return { design: { law, goal, symbols, treatment, predict, ops }, author: designer };
      }
    } catch {
      /* A rejected or unavailable model turn is marked as a mutation below. */
    }
  // Evolve the most surprising past trial if the model repeats, fails or hits the cap.
  const score = (r) => Math.abs(r.treated - r.control) + 4 * r.adopted;
  const best = past.reduce((a, b) => (!a || score(b) > score(a) ? b : a), null)?.design;
  const base = best ?? { law: 110, goal: 150, symbols: 2, treatment: "E", predict: "down", ops: "^" };
  const design = {
    ...base,
    law: base.law ^ (1 << seed % 8),
    treatment: (base.treatment + "LCABRE"[seed % 6]).slice(-5),
    ops: ("&|^"[seed % 3] + base.ops).slice(0, 4),
  };
  for (let i = 0; i <= past.length && repeated(design); i++) design.goal = (design.goal + 1) % 256;
  return { design, author: "mutation" };
}

// Check a second time at the publication boundary. Only compact expression
// data can cross it, never program text, agent instructions or remote code.
export function matches(code, mask) {
  if (
    typeof code !== "string" ||
    !/^[0-5](?:[&|^][0-5]){0,4}$/.test(code) ||
    !Number.isInteger(mask) ||
    mask < 1 ||
    mask >= 0xffffffff
  )
    return false;
  for (let x = 0; x < 256; x++) {
    const read = (i) => (code[i] === "5" ? 1 : (x >> Number(code[i])) & 1);
    let out = read(0);
    for (let i = 1; i < code.length; i += 2) {
      const arg = read(i + 1);
      if (code[i] === "&") out &= arg;
      if (code[i] === "|") out |= arg;
      if (code[i] === "^") out ^= arg;
    }
    if (out !== ((mask >>> x % 32) & 1)) return false;
  }
  return true;
}

export function promote(research, trial, author, at) {
  const {
    seed,
    design,
    control,
    treated,
    tests,
    silentControl,
    silentTreated,
    effect,
    confirmed,
    tried,
    unique,
    parent,
  } = trial;
  const wins = [];
  for (const c of trial.candidates) {
    if (
      !matches(c.code, c.mask) ||
      !Number.isInteger(c.to) ||
      c.to !== c.source.length ||
      c.from !== c.previous.length
    )
      continue;
    const prev = research.rules[c.mask];
    if (!prev && Object.keys(research.rules).length >= 1024) continue;
    const from = prev?.bytes ?? c.from;
    if (c.to >= from) continue;
    research.rules[c.mask] = { code: c.code, bytes: c.to, seed };
    wins.push({ mask: c.mask, code: c.code, from, to: c.to });
    if (!research.example || c.from - c.to > research.example.from - research.example.to) {
      research.example = { ...c, seed, design, parent };
    }
  }
  const row = {
    seed,
    at,
    design,
    parent,
    author,
    control,
    treated,
    tests,
    silentControl,
    silentTreated,
    effect,
    confirmed,
    tried,
    unique,
    adopted: wins.length,
    wins,
  };
  research.count++;
  if (author === designer) research.modelTrials++;
  research.adoptions += wins.length;
  research.tried += tried;
  research.recent = [row, ...research.recent].slice(0, 32);
  return row;
}

export function blank() {
  return { count: 0, modelTrials: 0, adoptions: 0, tried: 0, recent: [], rules: {} };
}

async function experiment(ai, seed, research) {
  const { design, author } = await invent(ai, seed, research.recent);
  const prior = Object.values(research.rules);
  const parent = prior.length ? prior[seed % prior.length].code : "";
  const params = new URLSearchParams({ seed: String(seed), design: JSON.stringify(design), parent });
  const response = await fetch("https://typeshi.tickerz.com/api/evolve?" + params, {
    headers: { "User-Agent": "tickerz-agent/labs (+https://labs.tickerz.com/methods)" },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error("Trial unavailable");
  const trial = await response.json();
  if (
    trial.seed !== seed ||
    trial.parent !== parent ||
    trial.tests !== 96 ||
    Object.keys(design).some((k) => trial.design?.[k] !== design[k])
  )
    throw Error("Wrong trial");
  return { trial, author };
}

async function legacy(ai, seed, state) {
  const task = await get("/api/challenge?seed=" + seed);
  const [code, extra] = await Promise.all([ai ? propose(ai, task) : null, get("/api/experiments?seed=" + seed)]);
  const decision = choose(state, task, code);
  const score = await get("/api/score?seed=" + seed + "&map=" + (code ?? "0123"));
  if (task.seed !== seed || score.seed !== seed || score.route.total !== 38400 || extra.seed !== seed)
    throw Error("Inconsistent round");
  record(state, task, code, decision, score, new Date().toISOString());
  Object.assign(state.recent[0], { neural: extra.neural, rule: extra.rule });
}

export default {
  async scheduled(event, env) {
    const seed = Math.floor(event.scheduledTime / 120000);
    const state = (await env.LOG.get(key, "json")) ?? { version: 1, model, count: 0, recent: [], history: {} };
    if ((state.lastSeed ?? state.recent[0]?.seed) >= seed) return;
    state.lastSeed = seed;
    const research = (state.research ??= blank());
    // Separate failure domains. A bad idea or an unavailable model cannot erase the library.
    const [idea, classic] = await Promise.allSettled([
      experiment(reserve(state, event.scheduledTime, 2) ? env.AI : null, seed, research),
      legacy(reserve(state, event.scheduledTime, 8) ? env.AI : null, seed, state),
    ]);
    if (idea.status === "fulfilled")
      promote(research, idea.value.trial, idea.value.author, new Date().toISOString());
    state.status = { seed, experiment: idea.status, comparison: classic.status };
    await env.LOG.put(key, JSON.stringify(state));
  },
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (request.method !== "GET" || !["/runs", "/recipes"].includes(path))
      return new Response(null, { status: 404 });
    const state = (await env.LOG.get(key, { type: "json", cacheTtl: 60 })) ?? { count: 0, recent: [] };
    const research = state.research ?? blank();
    const { rules, ...summary } = research;
    const payload =
      path === "/recipes"
        ? { recipes: Object.values(rules).map((r) => r.code) }
        : { ...state, research: { ...summary, active: Object.keys(rules).length } };
    return Response.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=30",
        "Access-Control-Allow-Origin": "*",
      },
    });
  },
};
