// The syntax evolution loop.
//   1. start from the shipped view of each kind (BASE)
//   2. mutate it into candidate surface syntaxes
//   3. keep only candidates that round-trip losslessly through the canonical tree
//   4. have a model write every benchmark task in each candidate's syntax
//   5. score = correct per thousand tokens (prompt + syntax spec + reply); parse must reproduce the exact tree,
//      and a code answer must also pass `typeshi check`
//   6. a candidate ships only if it strictly beats the current view's score; repeat
// Code candidates draw only from keywords the compiler accepts and layout, and must also pass `typeshi check`
// on every good corpus tree and be refused with the expected code on every bad one.
// Every generation is written to bench/generations/. Without --live and a key nothing is scored and
// nothing ships: the log records the candidates, their validity and their prompt cost, and says so.
import { mkdirSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { BENCH, lexTokens, provenance } from "../lib/common.mjs";
import { createClient, codeOf, BudgetExceeded } from "../lib/model.mjs";
import { BASE, CORPUS, CODE_CHOICES, KEYSETS, SPEC_TREE, makeView, machineView, codeView, renderAny, parseAny, roundTrips, same, intent, LINES } from "./tree.mjs";
import { checkerAgrees, checkerOf } from "./check.mjs";

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// The code pool is CODE_CHOICES: only keywords the compiler accepts and layout. The English pool rewrites sentences.
const POOL = {
  english: {
    program: ["Program {name}.", "The program is called {name}.", "{name} is the program."],
    ticker: ["{name} is money with {decimals} decimals.", "Unit {name} has {decimals} decimals.", "{name}: {decimals} decimals."],
    price: ["{name} is a price with {decimals} decimals of {quote} per {base}.", "Price {name}: {decimals} decimals of {quote} per {base}.", "{name} prices {base} in {quote} with {decimals} decimals."],
    frame: ["Record {name} holds {fields}.", "{name} is a record with {fields}.", "Record {name}: {fields}."],
    iou: ["{frame}.{field} is money owed to the program.", "{frame}.{field} is owed.", "Owed: {frame}.{field}."],
    fnSigned: ["Function {name}, signed by {signer}, takes {params}.", "{name} is a function signed by {signer} taking {params}.", "Function {name} for {signer}: {params}."],
    writeTied: ["It writes {name}, a {frame} its signer owns.", "Writes {name} ({frame}), owner checked.", "{name} is a {frame} only its owner may write."],
    writePublic: ["It writes {name}, a {frame} anyone may write.", "Writes {name} ({frame}), public.", "{name} is a {frame} anyone may write."],
    in: ["{arg} comes in from the signer.", "Take {arg} in.", "In: {arg}."],
    out: ["{arg} goes out of the vault.", "Pay {arg} out.", "Out: {arg}."],
    add: ["Then add {arg} to {target}.", "Add {arg} to {target}.", "{target} grows by {arg}."],
    sub: ["Then subtract {arg} from {target}.", "Subtract {arg} from {target}.", "{target} shrinks by {arg}."],
    set: ["Then set {target} to {arg}.", "Set {target} to {arg}.", "{target} becomes {arg}."],
  },
};
const ITEMS = { english: [["{n} as {t}", " and "], ["{n} ({t})", ", "], ["{n} of type {t}", "; "]] };
const pick = (xs, rand) => xs[Math.floor(rand() * xs.length)];

/** Mutate a view: redraw one to three choices from its pool. Code views only change keywords and layout. */
export function mutate(v, rand, serial) {
  if (v.kind === "machine") return machineView(`machine/g${serial}`, pick(Object.values(KEYSETS), rand));
  if (v.kind === "code") {
    const kw = { ...v.kw }, lay = { ...v.lay };
    const axes = [...Object.keys(CODE_CHOICES.kw).map((k) => ["kw", k]), ...Object.keys(CODE_CHOICES.lay).map((k) => ["lay", k])];
    const n = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) { const [g, k] = pick(axes, rand); (g === "kw" ? kw : lay)[k] = pick(CODE_CHOICES[g][k], rand); }
    return codeView(`code/g${serial}`, kw, lay);
  }
  const t = { ...v.t };
  const n = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) { const k = pick(Object.keys(POOL.english), rand); t[k] = pick(POOL.english[k], rand); }
  let [item, sep] = [v.item, v.sep];
  if (rand() < 0.3) [item, sep] = pick(ITEMS.english, rand);
  return makeView(`english/g${serial}`, "english", t, item, sep);
}

/** What the model is shown: the rules, and one reference program (not in the corpus) written in the view. */
export const specOf = (v) => {
  const rules = v.kind === "machine" ? `JSON with the keys ${Object.values(v.keys).join(", ")}. Write in and out steps with only op and arg.`
    : v.kind === "code" ? "typeshi: the program as typeshi source, which must pass `typeshi check`. One cap_table per function, named in PascalCase; token accounts from, to, vault_tokens and vault only when money moves in or out."
    : `One sentence per line; lines under a function are indented two spaces. List items look like "${v.item}" joined by "${v.sep}"; an empty list is "${v.none}". Line shapes:\n${LINES.map((k) => `${k}: ${v.t[k]}`).join("\n")}`;
  return `${rules}\n\nExample (${intent(SPEC_TREE)}):\n${renderAny(SPEC_TREE, v)}`;
};

/** The gate. Lossless on every corpus tree, and for code, in agreement with the compiler on every good and
 *  bad tree. `check` is a checker (see check.mjs); the default runs the native binary. */
export function lossless(v, check) {
  const rt = roundTrips(v, CORPUS);
  if (!rt.ok || v.kind !== "code") return rt;
  const ck = checkerAgrees(v, check);
  return ck.ok ? rt : { ok: false, failures: [...ck.good.filter((g) => !g.passes).map((g) => ({ tree: g.tree, why: "typeshi check refused it" })), ...ck.bad.filter((b) => !b.matched).map((b) => ({ tree: b.tree, why: `expected ${b.expect}, got ${b.codes.join(", ") || "a pass"}` }))] };
}

/** Score one view: the model writes each task in the view's syntax. Returns null scores in dry mode. */
export async function scoreView(v, client, tasks = CORPUS, check) {
  const rows = [];
  let promptTokens = 0;
  for (const t of tasks) {
    const prompt = `Syntax:\n${specOf(v)}\n\nTask: ${intent(t)}\nReply with only the program in that syntax, in one fenced block.`;
    promptTokens += lexTokens(prompt);
    if (client.state.mode !== "live") { rows.push({ task: t.name, correct: null, tin: lexTokens(prompt), tout: null }); continue; }
    const r = await client.complete(prompt);
    let correct = false, outTree = null;
    try {
      const src = codeOf(r.text).trim();
      outTree = parseAny(src, v);
      correct = same(outTree, t) && (v.kind !== "code" || checkerOf(check)(src + "\n").ok);
    } catch { /* unparseable is wrong */ }
    rows.push({ task: t.name, correct, tin: r.tin, tout: r.tout, outTree });
  }
  const scored = rows.every((r) => r.correct !== null);
  const pass = scored ? rows.filter((r) => r.correct).length / rows.length : null;
  const tokens = scored ? rows.reduce((a, r) => a + r.tin + r.tout, 0) / rows.length : null;
  return { rows, promptTokensPerTask: Math.round(promptTokens / tasks.length), passRate: pass, meanTokens: tokens, score: scored ? +(pass / (tokens / 1000)).toFixed(4) : null };
}

export async function evolve({ live = false, budgetUsd = 1, model, generations = 3, candidates = 3, seed = 1 } = {}) {
  const client = createClient({ live, budgetUsd, model });
  const rand = rng(seed);
  const dir = join(BENCH, "generations");
  mkdirSync(dir, { recursive: true });
  const start = readdirSync(dir).filter((f) => /^gen-\d+/.test(f)).length;
  const current = { ...BASE };
  const currentScore = {};
  const log = [];
  let serial = start * 100;
  try {
    for (const kind of Object.keys(current)) { const s = await scoreView(current[kind], client); currentScore[kind] = s; }
    for (let g = 0; g < generations; g++) {
      const entry = { generation: start + g + 1, ...provenance(), mode: client.state.mode, seed, views: {} };
      for (const kind of Object.keys(current)) {
        const incumbent = current[kind];
        const cands = [];
        for (let i = 0; i < candidates; i++) {
          const v = mutate(incumbent, rand, ++serial);
          const rt = lossless(v);
          const c = { id: v.id, view: v, roundTrip: rt.ok, failures: rt.failures.slice(0, 2), sample: rt.ok ? renderAny(CORPUS[0], v) : null };
          if (rt.ok) c.result = await scoreView(v, client); else c.result = null;
          cands.push(c);
        }
        const scoredBest = cands.filter((c) => c.result?.score != null).sort((a, b) => b.result.score - a.result.score)[0];
        const inc = currentScore[kind];
        const ships = !!scoredBest && inc.score != null && scoredBest.result.score > inc.score;
        entry.views[kind] = { incumbent: { id: incumbent.id, score: inc.score, passRate: inc.passRate, promptTokensPerTask: inc.promptTokensPerTask }, candidates: cands.map(({ view, ...c }) => ({ ...c, template: view })), ships: ships ? scoredBest.id : null, reason: ships ? "strictly higher correct-per-kilotoken, lossless round trip" : scoredBest ? "no candidate beat the incumbent" : client.state.mode === "live" ? "no scored lossless candidate" : "dry run: nothing is scored, so nothing ships" };
        if (ships) { current[kind] = scoredBest.view; currentScore[kind] = scoredBest.result; }
      }
      entry.spend = { ...client.state };
      writeFileSync(join(dir, `gen-${String(entry.generation).padStart(3, "0")}.json`), JSON.stringify(entry, null, 2) + "\n");
      log.push({ generation: entry.generation, shipped: Object.fromEntries(Object.entries(entry.views).map(([k, v]) => [k, v.ships])) });
    }
  } catch (e) {
    if (!(e instanceof BudgetExceeded)) throw e;
    log.push({ stopped: e.message });
  }
  return { mode: client.state.mode, spend: client.state, summary: { generationsRun: log.length, shipped: log.filter((l) => l.shipped).map((l) => l.shipped), current: Object.fromEntries(Object.entries(current).map(([k, v]) => [k, v.id])) }, log };
}
