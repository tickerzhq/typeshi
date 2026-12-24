#!/usr/bin/env node
// The teaching loop: a model changes typeshi, gates decide, the language writes its own primer, and a model that
// has seen nothing but the primer is examined on held-out tasks.
//
//   node bench/evolve/teach.mjs plan                                    # the calls a run makes and their worst cost
//   node bench/evolve/teach.mjs run --live [--budget 1] [--generations 3] [--repeats 1] [--model id]
//   node bench/evolve/teach.mjs verify bench/generations/teach-<date>.json   # replay a run, no key needed
//
// One generation:
//   1. propose  a model sees the current words and why earlier proposals failed, and changes up to 8 of them
//   2. meaning  the compiler must emit byte-identical Rust for all 17 corpus programs it accepts or refuse them
//               with the same codes (bench/native/neuralese.mjs, `evaluate`); a failure goes back to step 1
//   3. primer   a model writes the primer from the word table and one example program that is not a task
//   4. exam     a fresh call per task holds only the primer and the task; no earlier message, no typeshi docs
//   5. win      it ships only if it passes at least as many tasks as its parent and more per 1,000 tokens
//   6. record   accepted or not, the generation is a link: parent hash, change, gates, primer, every reply, scores
//
// The tasks are held out from the proposer and the primer writer. The meaning gate does read them, by compiler only.
// Without --live and a key nothing runs and nothing is written: a run that did not happen leaves no file.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BENCH, lexTokens, provenance } from "../lib/common.mjs";
import { BudgetExceeded, codeOf, createClient, keyStatus } from "../lib/model.mjs";
import { CORPUS, PROGRAM_ID, SPEC_TREE, intent } from "./tree.mjs";
import { codeView, renderCode } from "../native/tree.mjs";
import { Judge, OPT_IN, RUST_FORMS, WORDS, corpus, evaluate } from "../native/neuralese.mjs";
import { rewrite_with, transpile, transpile_with } from "../../site/src/wasm/typeshi_wasm.js";

export const TASKS = CORPUS;
export const MAX_CHANGES = 8;
export const TRIES = 3;
const MAX_REPLY = 3000;
/** Generation 0 is typeshi as it ships: every word the slang, no Rust form changed. */
export const SHIPPED = { words: [], rust: [] };

const VIEW = codeView("n0");
const slangOf = (t) => renderCode(t, VIEW);
const keyOf = (slang, place) => `${slang}@${place}`;
const KEYS = new Map(WORDS.map(([plain, slang, place]) => [keyOf(slang, place), { slang, place, means: plain }]));
const sha = (s) => createHash("sha256").update(s).digest("hex");
const round = (x) => +x.toFixed(4);

/** A program in a dialect, written by the compiler's own rewrite. */
export function write(tree, table) {
  const r = JSON.parse(rewrite_with(slangOf(tree), JSON.stringify(table)));
  if (!r.ok) throw Error(`${tree.name}: ${r.error}`);
  return r.source;
}

/** What two answers must share: the Rust, without comments, line breaks (a longer name wraps a line) and without the text of error messages, which no task
 *  gives. The compiler drops `#[iou]`, so the marks on money owed are counted in the source. */
const meaning = (rust) => rust.replace(/\/\/.*$/gm, "").replace(/#\[error_code[\s\S]*$/, "").replace(/Cope::\w+/g, "Cope").replace(/\s+/g, "");
const owed = (src, table) => {
  const words = ["iou", "owed", ...table.words.filter(([, s, p]) => s === "iou" && p === "Attr").map(([w]) => w)];
  return (src.match(/#\[\s*\w+\s*\]/g) ?? []).filter((a) => words.includes(a.replace(/\W/g, ""))).length;
};

/** Is this source the task's program, written in this dialect? */
export function grade(src, tree, table) {
  const body = src.trimStart().startsWith(OPT_IN.trim()) ? src.trimStart().slice(OPT_IN.trim().length) : src;
  let out;
  try { out = JSON.parse(transpile_with(body, JSON.stringify(table), false)); } catch (e) { return { pass: false, why: `the compiler stopped: ${e.message}` }; }
  if (!out.ok) return { pass: false, why: out.diags.filter((d) => d.severity === "error").map((d) => d.code ?? d.message).slice(0, 3).join("; ") };
  const want = slangOf(tree);
  if (meaning(out.rust) !== meaning(JSON.parse(transpile(want, false)).rust)) return { pass: false, why: "compiles to a different program" };
  if (owed(body, table) !== owed(want, SHIPPED)) return { pass: false, why: "money owed is not marked as the task says" };
  return { pass: true, why: "" };
}

/** A proposal's JSON applied to its parent's table. Throws with the reason the proposer is shown. */
export function apply(parent, change) {
  const words = new Map(parent.words.map(([w, s, p]) => [keyOf(s, p), w]));
  const rust = new Set(parent.rust);
  const w = Object.entries(change?.words ?? {}), f = Object.entries(change?.rust ?? {});
  if (!w.length && !f.length) throw Error("the proposal changes nothing");
  if (w.length + f.length > MAX_CHANGES) throw Error(`at most ${MAX_CHANGES} changes in one generation`);
  for (const [k, v] of w) {
    if (!KEYS.has(k)) throw Error(`${k} is not a key`);
    if (typeof v !== "string") throw Error(`${k} needs a word`);
    if (v === KEYS.get(k).slang) words.delete(k); else words.set(k, v);
  }
  for (const [k, v] of f) {
    if (!RUST_FORMS.includes(k)) throw Error(`${k} is not a Rust form`);
    if (typeof v !== "boolean") throw Error(`${k} takes true or false`);
    if (v) rust.add(k); else rust.delete(k);
  }
  const table = { words: [...KEYS].filter(([k]) => words.has(k)).map(([k, { slang, place }]) => [words.get(k), slang, place]), rust: RUST_FORMS.filter((r) => rust.has(r)) };
  if (JSON.stringify(table) === JSON.stringify(parent)) throw Error("the proposal changes nothing");
  return table;
}

let judge = null;
/** Gate on meaning: identical Rust and identical refusals on the whole corpus, and an example that still compiles. */
export function meaningGate(table) {
  judge ??= new Judge(corpus());
  const e = evaluate(judge, table);
  if (!e.ok) return { ok: false, why: e.why ?? "the compiler reads a corpus program differently" };
  const g = grade(write(SPEC_TREE, table), SPEC_TREE, table);
  return g.pass ? { ok: true, corpusTokens: e.total } : { ok: false, why: `the example program: ${g.why}` };
}

const wordList = (table) => [...KEYS].map(([k, { slang, place, means }]) => `${k}  now ${JSON.stringify(table.words.find(([, s, p]) => s === slang && p === place)?.[0] ?? slang)}  means ${means}`).join("\n");

export const proposePrompt = (table, rejected) => `You are changing the vocabulary of typeshi, a language for programs that move money. Other AI models learn it from a short primer and are scored on writing correct programs per 1,000 tokens, primer included. The words need not be human words. Meaning cannot change: a compiler checks that every existing program still produces identical output.

Keys, their current word and what each means:
${wordList(table)}

Rust forms (true writes plain Rust, false writes the older slang):
${RUST_FORMS.map((r) => `${r}  now ${table.rust.includes(r)}`).join("\n")}

A word is a Rust identifier, not a Rust keyword, not used twice, and not a name programs already use.
${rejected.length ? `\nRejected so far:\n${rejected.map((r) => `- ${JSON.stringify(r.change)}: ${r.why}`).join("\n")}\n` : ""}
Change at most ${MAX_CHANGES} entries. Reply with one fenced JSON block: {"words": {"key": "word"}, "rust": {"form": true}, "why": "one sentence"}`;

export const primerPrompt = (table) => `Write the primer for a programming language. Its only reader is an AI model that has never seen the language, must write correct programs from the primer alone, and pays for every token of it. Teach every construct in the example. Show a complete program.

Words of the language and what each means:
${[...KEYS.values()].map(({ slang, place, means }) => `${table.words.find(([, s, p]) => s === slang && p === place)?.[0] ?? slang}  (${place})  ${means}`).join("\n")}

The example asks: ${intent(SPEC_TREE)}

Its program:
${write(SPEC_TREE, table)}

Reply with only the primer, no preamble.`;

export const examPrompt = (primer, tree) => `${primer}

---
Task: ${intent(tree)}
The program id is ${PROGRAM_ID}. Name each function's account list after the function in PascalCase. Name token accounts from, to and vault_tokens, and the program's signer vault with the seed b"vault".
Reply with only the program, in one fenced block.`;

/** Correct answers per 1,000 tokens of prompt and reply. */
export function score(rows) {
  const tokens = rows.reduce((n, r) => n + r.tin + r.tout, 0);
  const passed = rows.filter((r) => r.pass).length;
  return { passed, asked: rows.length, tokens, perThousand: tokens ? round((passed * 1000) / tokens) : 0 };
}
export const wins = (child, parent) => child.passed >= parent.passed && child.perThousand > parent.perThousand;

/** The primer for a table, then the exam. Each question is its own call, with nothing but the primer before it. */
async function teach(table, client, repeats) {
  const p = await client.complete(primerPrompt(table));
  const primer = p.text.trim();
  if (!primer) return { primer, rows: [], score: score([]) };
  const rows = [];
  for (let n = 0; n < repeats; n++) for (const t of TASKS) {
    const r = await client.complete(examPrompt(primer, t));
    rows.push({ task: t.name, repeat: n, tin: r.tin, tout: r.tout, reply: r.text, ...grade(codeOf(r.text), t, table) });
  }
  return { primer, rows, score: score(rows) };
}

const seal = (body) => ({ ...body, hash: sha(JSON.stringify(body)) });

/** Run the loop. `client` is injected by the tests; anything but a live client is marked by its own mode. */
export async function run({ client, generations = 3, repeats = 1, onLink = () => {} }) {
  const links = [];
  const push = (body) => { links.push(seal(body)); onLink(links); return links.at(-1); };
  let stopped = null;
  try {
    const first = await teach(SHIPPED, client, repeats);
    push({ generation: 0, parent: null, shipped: true, table: SHIPPED, proposals: [], exam: first, reason: "typeshi as it ships" });
    let current = { table: SHIPPED, score: first.score };
    for (let g = 1; g <= generations; g++) {
      const proposals = [];
      let table = null;
      // Failed proposals of the whole run are shown to the next one, so it does not repeat them.
      const past = links.flatMap((l) => [...l.proposals.filter((p) => !p.ok), ...(l.shipped ? [] : [{ change: l.proposals.at(-1)?.change, why: l.reason }])]);
      while (!table && proposals.length < TRIES) {
        const r = await client.complete(proposePrompt(current.table, [...past, ...proposals].slice(-8)));
        let change = null;
        try {
          change = JSON.parse(codeOf(r.text));
          const next = apply(current.table, change);
          const gate = meaningGate(next);
          proposals.push({ change, table: next, ...gate, why: gate.why ?? "" });
          if (gate.ok) table = next;
        } catch (e) {
          if (e instanceof BudgetExceeded) throw e;
          proposals.push({ change: change ?? r.text.slice(0, 400), table: null, ok: false, why: e.message });
        }
      }
      if (!table) { push({ generation: g, parent: links.at(-1).hash, shipped: false, table: current.table, proposals, exam: null, reason: `no proposal kept every program's meaning in ${TRIES} tries` }); continue; }
      const exam = await teach(table, client, repeats);
      const shipped = wins(exam.score, current.score);
      push({ generation: g, parent: links.at(-1).hash, shipped, table: shipped ? table : current.table, proposals, exam, reason: shipped ? "beat its parent" : `did not beat its parent: ${exam.score.passed} of ${exam.score.asked} at ${exam.score.perThousand} per 1,000 tokens, against ${current.score.passed} at ${current.score.perThousand}` });
      if (shipped) current = { table, score: exam.score };
    }
  } catch (e) {
    if (!(e instanceof BudgetExceeded)) throw e;
    stopped = e.message;
  }
  return { links, stopped };
}

/** Replay a run without a model: links, hashes, gates, every grade, every score and every decision. The token counts
 *  and the replies are the provider's word; nothing here can prove which model wrote them. */
export function verify(record) {
  const bad = [];
  let current = null, before = null;
  for (const l of record.links ?? []) {
    const { hash, ...body } = l;
    const at = `generation ${l.generation}`;
    const say = (why) => bad.push(`${at}: ${why}`);
    if (sha(JSON.stringify(body)) !== hash) say("its hash does not match its contents");
    if (l.parent !== (before?.hash ?? null)) say("it does not follow the link before it");
    if (l.generation !== (before ? before.generation + 1 : 0)) say("a generation is missing");
    let table = l.generation === 0 ? SHIPPED : null;
    for (const p of l.proposals) {
      let next = null, ok = false;
      try { next = apply(current.table, p.change); ok = meaningGate(next).ok; } catch { /* refused then, refused now */ }
      if (ok !== p.ok) say(`a proposal was ${p.ok ? "accepted" : "refused"} and is now ${ok ? "accepted" : "refused"}`);
      if (ok) table = next;
    }
    let shipped = l.generation === 0;
    if (l.exam) {
      for (const r of l.exam.rows) {
        const t = TASKS.find((x) => x.name === r.task);
        if (!t || !table || grade(codeOf(r.reply), t, table).pass !== r.pass) say(`${r.task} grades differently`);
      }
      const s = score(l.exam.rows);
      if (JSON.stringify(s) !== JSON.stringify(l.exam.score)) say("its score does not add up");
      if (current) shipped = wins(s, current.score);
      if (shipped) current = { table, score: s };
    }
    if (shipped !== l.shipped) say(`it ${l.shipped ? "shipped" : "did not ship"} against the rule`);
    if (current && JSON.stringify(l.table) !== JSON.stringify(current.table)) say("it records another language than the one that stands");
    before = l;
  }
  if (!record.links?.length) bad.push("no generations");
  return { ok: bad.length === 0, bad };
}

/** The calls of a run and the most they can cost at the bench's prices: what --budget is checked against. */
export function plan({ generations = 3, repeats = 1 } = {}) {
  const exams = TASKS.length * repeats;
  const calls = 1 + exams + generations * (TRIES + 1 + exams);
  const [pin, pout] = [Number(process.env.BENCH_PRICE_IN ?? 15), Number(process.env.BENCH_PRICE_OUT ?? 75)];
  const largest = Math.max(lexTokens(proposePrompt(SHIPPED, [])), lexTokens(primerPrompt(SHIPPED)), MAX_REPLY + lexTokens(examPrompt("", TASKS[1])));
  return { generations, repeats, heldOutTasks: TASKS.map((t) => t.name), mostCalls: calls, perMillion: { in: pin, out: pout }, worstUsd: +((calls * (largest * 1.5 * pin + MAX_REPLY * pout)) / 1e6).toFixed(2), key: keyStatus().have ? "present" : "missing" };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, ...rest] = process.argv.slice(2);
  const num = (n, d) => { const i = rest.indexOf(n); return i < 0 ? d : Number(rest[i + 1]); };
  const text = (n) => { const i = rest.indexOf(n); return i < 0 ? undefined : rest[i + 1]; };
  const opts = { generations: num("--generations", 3), repeats: num("--repeats", 1) };
  if (cmd === "plan") console.log(JSON.stringify(plan(opts), null, 2));
  else if (cmd === "verify" && rest[0]) {
    const r = verify(JSON.parse(readFileSync(rest[0], "utf8")));
    console.log(r.ok ? "every link, gate, grade and decision replays" : r.bad.join("\n"));
    process.exitCode = r.ok ? 0 : 1;
  } else if (cmd === "run") {
    const client = createClient({ live: rest.includes("--live"), budgetUsd: num("--budget", 1), model: text("--model"), maxTokens: MAX_REPLY });
    if (client.state.mode !== "live") {
      console.error(`nothing ran and nothing was written: a run needs --live and ${keyStatus().needs ?? "a key"}`);
      process.exitCode = 2;
    } else {
      const from = provenance();
      const dir = join(BENCH, "generations");
      mkdirSync(dir, { recursive: true });
      const file = join(dir, `teach-${from.date.replace(/[:.]/g, "-")}.json`);
      const save = (links, stopped = null) => writeFileSync(file, JSON.stringify({ loop: "typeshi-teach/1", ...from, model: client.state.model, ...opts, spend: { ...client.state }, stopped, links }, null, 2) + "\n");
      // Saved after every link, so a stop at the budget keeps what was paid for.
      const { links, stopped } = await run({ client, ...opts, onLink: (l) => save(l) });
      save(links, stopped);
      for (const l of links) console.log(`${l.generation}  ${l.shipped ? "shipped" : "rejected"}  ${l.exam ? `${l.exam.score.passed}/${l.exam.score.asked}  ${l.exam.score.perThousand} per 1,000 tokens` : "no exam"}  ${l.reason}`);
      console.log(`${stopped ? `stopped: ${stopped}\n` : ""}spent $${client.state.spentUsd.toFixed(4)} at the bench's prices. ${file.split("/bench/")[1]}`);
    }
  } else { console.error("usage: node bench/evolve/teach.mjs <plan|run --live|verify file> [--budget usd] [--generations n] [--repeats n] [--model id]"); process.exitCode = 2; }
}
