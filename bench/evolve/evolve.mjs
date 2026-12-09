// The syntax evolution loop.
//   1. start from the shipped view of each kind (BASE)
//   2. mutate it into candidate surface syntaxes
//   3. keep only candidates that round-trip losslessly through the canonical tree
//   4. have a model write every benchmark task in each candidate's syntax
//   5. score = correct per thousand tokens (prompt + syntax spec + reply); parse must reproduce the exact tree
//   6. a candidate ships only if it strictly beats the current view's score; repeat
// Every generation is written to bench/generations/. Without --live and a key nothing is scored and
// nothing ships: the log records the candidates, their validity and their prompt cost, and says so.
import { mkdirSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { BENCH, lexTokens, provenance } from "../lib/common.mjs";
import { createClient, codeOf, BudgetExceeded } from "../lib/model.mjs";
import { BASE, CORPUS, makeView, machineView, render, parse, roundTrips, machineRoundTrips, renderMachine, parseMachine, same, intent, LINES } from "./tree.mjs";

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const POOL = {
  code: {
    program: ["stealth_launch {name}", "gm {name}", "prog {name}", "{name}:"],
    frame: ["frame {name} {fields}", "bag {name} {fields}", "struct {name} {fields}", "{name} = {fields}"],
    fn: ["lock_in fn {name}({params})", "fn {name}({params})", "play {name}({params})", "{name}({params}) ->"],
    fnSigned: ["lock_in fn {name}({params}) ser {signer}", "fn {name}({params}) by {signer}", "play {name}({params}) only {signer}", "{name}({params}) signed {signer}"],
    add: ["number_go_up {target} {arg}", "{target} += {arg}", "up {target} {arg}", "add {target} {arg}"],
    sub: ["number_go_down {target} {arg}", "{target} -= {arg}", "down {target} {arg}", "sub {target} {arg}"],
    set: ["mark_to_market {target} {arg}", "{target} = {arg}", "set {target} {arg}", "put {target} {arg}"],
  },
  english: {
    program: ["Program {name}.", "The program is called {name}.", "{name} is the program."],
    frame: ["Record {name} holds {fields}.", "{name} is a record with {fields}.", "Record {name}: {fields}."],
    fn: ["Function {name} takes {params}.", "{name} is a function taking {params}.", "Function {name}: {params}."],
    fnSigned: ["Function {name}, signed by {signer}, takes {params}.", "{name} is a function signed by {signer} taking {params}.", "Function {name} for {signer}: {params}."],
    add: ["Then add {arg} to {target}.", "Add {arg} to {target}.", "{target} grows by {arg}."],
    sub: ["Then subtract {arg} from {target}.", "Subtract {arg} from {target}.", "{target} shrinks by {arg}."],
    set: ["Then set {target} to {arg}.", "Set {target} to {arg}.", "{target} becomes {arg}."],
  },
};
const ITEMS = { code: [["{n}:{t}", ", "], ["{n} {t}", ","], ["{t} {n}", ", "]], english: [["{n} as {t}", " and "], ["{n} ({t})", ", "], ["{n} of type {t}", "; "]] };
const KEYS = [{ name: "name", frames: "frames", fields: "fields", fns: "fns", params: "params", signer: "signer", steps: "steps", op: "op", target: "target", arg: "arg" },
  { name: "n", frames: "f", fields: "fl", fns: "g", params: "p", signer: "s", steps: "st", op: "o", target: "t", arg: "a" }];

/** Mutate a view: re-draw one to three line templates (and sometimes the list style) from the pools. */
export function mutate(v, rand, serial) {
  if (v.kind === "machine") { const keys = KEYS[Math.floor(rand() * KEYS.length)]; return machineView(`machine/g${serial}`, keys); }
  const t = { ...v.t };
  const n = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) { const k = LINES[Math.floor(rand() * LINES.length)]; const p = POOL[v.kind][k]; t[k] = p[Math.floor(rand() * p.length)]; }
  let [item, sep] = [v.item, v.sep];
  if (rand() < 0.3) [item, sep] = ITEMS[v.kind][Math.floor(rand() * ITEMS[v.kind].length)];
  return makeView(`${v.kind}/g${serial}`, v.kind, t, item, sep);
}

const specOf = (v) => (v.kind === "machine" ? `JSON with the keys ${Object.values(v.keys).join(", ")}; fields and params are [name,type] pairs; signer is null when unsigned; steps have op (add|sub|set), target, arg.`
  : `One item per line. Line shapes (placeholders in braces; list items look like "${v.item}" joined by "${v.sep}"; steps are indented two spaces under their function):\n${LINES.map((k) => `${k}: ${v.t[k]}`).join("\n")}`);
const renderAny = (t, v) => (v.kind === "machine" ? renderMachine(t, v) : render(t, v));
const parseAny = (s, v) => (v.kind === "machine" ? parseMachine(s, v) : parse(s, v));
const lossless = (v) => (v.kind === "machine" ? machineRoundTrips(v, CORPUS) : roundTrips(v, CORPUS));

/** Score one view: the model writes each task in the view's syntax. Returns null scores in dry mode. */
export async function scoreView(v, client, tasks = CORPUS) {
  const rows = [];
  let promptTokens = 0;
  for (const t of tasks) {
    const prompt = `Syntax:\n${specOf(v)}\n\nTask: ${intent(t)}\nReply with only the program in that syntax, in one fenced block.`;
    promptTokens += lexTokens(prompt);
    if (client.state.mode !== "live") { rows.push({ task: t.name, correct: null, tin: lexTokens(prompt), tout: null }); continue; }
    const r = await client.complete(prompt);
    let correct = false, outTree = null;
    try { outTree = parseAny(codeOf(r.text).trim(), v); correct = same(outTree, t); } catch { /* unparseable is wrong */ }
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
