#!/usr/bin/env node
// Can a fresh mind learn a woven grammar from examples alone? Two languages of bench/grammar, their saved interpreters and programs, and learners who have never seen them.
//   node bench/woven/run.mjs learn <run>       seven model calls for one language, each stopped after sixty minutes. Running it again asks only what has no answer
//   node bench/woven/run.mjs grade [--json]    no model: grades every saved answer again
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ask, save, scrub, veil } from "../wordless/run.mjs";
import { seedOf } from "../nested/run.mjs";
import { held } from "../nested/world.mjs";
import { readAnswer } from "../nested/families.mjs";
import { gradeAnswer } from "../unfenced/run.mjs";
import { COMBINED, right } from "../depth/run.mjs";
import { load, prompts } from "../grammar/run.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), MINUTES = 60, LIMIT = MINUTES * 60 * 1000, N = held.length, FAILURES = 6;
export const RUNS = join(HERE, "runs"), PRINTED = join(HERE, "printed"), LANGUAGES = ["given-mae", "given-rue"], ARMS = { veiled: 4, jumbled: 2, scrambled: 1 };
/** The questions for which flat.mjs found no program without a weave inside a weave. Fixed before any learner. */
export const DEEP = { "given-mae": [11, 13, 14, 15, 16], "given-rue": [11, 13, 14] };
/** A right answer to every question, written by hand before any learner, in marks the 32 programs already use. */
export const ANSWERS = {
  "given-mae": ["%^+", "=-+=.*", "!!!", "+^+^", "&/-", "&.~&=!", "=+", "/!!-", "#*-#*.", "%+*%*+", "&=/&*.&-.", "&+-+.&++-.", "%#-%+.", "&+.&+%&++", "=%^=*.=-.", ":.&:.*:.~:.&:.*:%."],
  "given-rue": ["?%.?^+", "?=.?-+?.*", "!!!", "+^+^", "&/-", "&=~&.!", "@=.@.+", "/!!-", "?#.?*-?*.", "?%.?+*?*+", "&?/&=.&..&?.&*.&-.", "&+-+.&++-.", "?%.?@-?#.?..?@.?..?+.", "&+@&+%&+.&.@&..&.+", "?=.??^?%.?..??.?*.?-.", "%&*~&*."],
};

// How a program is put together, read by the language's own rule. depth 0: nothing woven. 1: parts, with no parts inside them. 2 and more: a weave inside a weave.
// returns: some owner's mark comes back, so a part is not in one piece.
const flat = { depth: 0, returns: false }, most = (xs) => ({ depth: Math.max(0, ...xs.map((x) => x.depth)), returns: xs.some((x) => x.returns) });
export const OWNERS = { "given-mae": "&:%=#", "given-rue": "&?@" };
/** The parts of the first owner in a strand, and how often its mark comes. */
export function unweave(run, strand) {
  const at = strand.findIndex((c) => OWNERS[run].includes(c)); if (at < 0) return null;
  const s = strand.slice(at), n = s.length;
  if (run === "given-mae") { let w = 2; while (w < n && (n % w || s.some((c, i) => i % w === 0 && c !== s[0]))) w++; return { width: w, bars: n < 2 ? 1 : n / w, parts: n < 2 ? [] : Array.from({ length: w - 1 }, (_, k) => s.filter((_, i) => i % w === k + 1)), after: [] }; }
  const next = s.indexOf(s[0], 1), w = next < 0 ? n : next; let bars = 0; while (s[bars * w] === s[0] && bars * w < n) bars++;
  return { width: w, bars, parts: Array.from({ length: w - 1 }, (_, k) => s.slice(0, bars * w).filter((_, i) => i % w === k + 1)), after: s.slice(bars * w) };
}
export function woven(run, program) {
  const read = (strand) => { const u = unweave(run, strand); if (!u) return flat; const inner = most(u.parts.map(read)), here = u.parts.length ? { depth: inner.depth + 1, returns: inner.returns || u.bars > 1 } : flat; return most([here, read(u.after)]); };
  return read([...program]);
}
/** Where the owners and the rests stand, whatever the other marks are. Two programs of one shape could be a copy with other steps in it. */
export const shape = (run, program) => [...program].map((c) => (c === "." ? "." : OWNERS[run].includes(c) ? "W" : "o")).join("");
/** Every program a learner wrote, in the inventor's own marks. A mark no example has becomes a question mark in a box. */
export const wrote = (run, raw) => { const v = veil(load(run), seedOf(run)), list = readAnswer(raw); return held.map((_, k) => (typeof list[k] === "string" ? v.show(list[k]).replaceAll("\0", "\ufffd") : "")); };

export function regrade(runs = RUNS) {
  const out = [];
  for (const run of LANGUAGES) for (const f of existsSync(join(runs, run)) ? readdirSync(join(runs, run)).filter((f) => /^(veiled|jumbled|scrambled)-\d\.raw\.md$/.test(f)).sort() : []) {
    const inv = load(run), [arm, n] = f.split(".")[0].split("-"), raw = readFileSync(join(runs, run, f), "utf8"), stopped = raw.startsWith("Stopped after"), { ok, answered } = stopped ? { ok: held.map(() => false), answered: 0 } : gradeAnswer(inv, "given", seedOf(run), arm, raw);
    const programs = stopped ? held.map(() => "") : wrote(run, raw), shapes = new Set(inv.programs.map((p) => shape(run, p))), how = programs.map((p) => woven(run, p)), mark = (f) => programs.map((p, k) => Number(ok[k] && f(p, k))).join("");
    out.push({ run, arm, learner: +n, solved: ok.filter(Boolean).length, of: N, answered, stopped, ok: ok.map(Number).join(""), nested: mark((p, k) => how[k].depth > 1), fresh: mark((p, k) => how[k].returns && !shapes.has(shape(run, p))) });
  }
  return out;
}
/** The scores of some learners. `deep` counts the questions of DEEP, each in its own language. */
const sum = (rows) => ({ solved: right(rows), combined: right(rows, COMBINED), deep: rows.reduce((n, r) => n + right([r], DEEP[r.run]), 0) });
export const BAR = { solved: 64, combined: 32, deep: 16 };
/** The reading, fixed before the first model call. It needs every learner. */
export function reading(rows) {
  for (const run of LANGUAGES) for (const [arm, n] of Object.entries(ARMS)) if (rows.filter((r) => r.run === run && r.arm === arm).length !== n) throw new Error(`${run} does not have every ${arm} learner, so nothing is read`);
  const of = (arm, only) => rows.filter((r) => r.arm === arm && (!only || r.run === only)), veiled = of("veiled"), got = sum(veiled), back = (arm) => of(arm).filter((r) => !r.stopped);
  const passes = (s, share = 1) => Object.keys(BAR).every((k) => s[k] >= BAR[k] * share), stopped = veiled.filter((r) => r.stopped), best = { solved: got.solved + N * stopped.length, combined: got.combined + COMBINED.length * stopped.length, deep: got.deep + stopped.reduce((n, r) => n + DEEP[r.run].length, 0) };
  const share = (rs) => (rs.length ? right(rs) / (N * rs.length) : null), jumbled = share(back("jumbled")), scrambled = share(back("scrambled"));
  const each = Object.fromEntries(LANGUAGES.map((run) => { const s = sum(of("veiled", run)); return [run, { ...s, asked: { solved: 4 * N, combined: 4 * COMBINED.length, deep: 4 * DEEP[run].length }, half: s.solved >= 2 * N && s.combined >= 2 * COMBINED.length && s.deep >= 2 * DEEP[run].length }]; }));
  const order = back("jumbled").length < 2 ? "not known" : jumbled < got.solved / (veiled.length * N) / 2 ? "yes" : "no";
  const says = scrambled === null ? "no scrambled learner answered, so nothing is read" : scrambled > 0.1 ? "the scrambled control failed, so nothing is read" : passes(got) ? { yes: "learned", no: "solved, but not shown to come from the order of the marks", "not known": "learned, with no word on the order of the marks" }[order]
    : passes(best) ? "not shown, and running out of time could be why" : got.solved >= BAR.solved ? "learned flat, not at depth" : "not learned";
  return { ...got, each, jumbled, scrambled, order, stopped: stopped.length, says };
}

const failed = () => LANGUAGES.map((r) => join(RUNS, r)).filter(existsSync).flatMap((d) => readdirSync(d).filter((f) => f.includes(".failed-")).map((f) => readFileSync(join(d, f), "utf8")));
/** The plan or the service said not now. That is not an answer and not a fault of the script, so it is not one of the six. */
export const limited = (why) => /limit|overloaded/i.test(why);
/** Asks, and saves what was printed before reading it. printed/ is not committed, because it names models and sessions. */
async function call(run, name, prompt) {
  const dir = join(RUNS, run); if (existsSync(join(dir, `${name}.raw.md`))) return console.log(`${run} ${name} has an answer already`);
  if (failed().filter((w) => !limited(w)).length >= FAILURES) throw new Error("six calls have failed, so nothing more is asked");
  const keep = (raw) => { save(dir, name, prompt, raw); console.log(`${run} ${name} saved`); }, id = `${run}-${name}-${Date.now()}`;
  try { keep(await ask(prompt, LIMIT, (out) => { mkdirSync(PRINTED, { recursive: true }); writeFileSync(join(PRINTED, `${id}.jsonl`), out); }) ?? `Stopped after ${MINUTES} minutes without an answer.`); } catch (e) {
    if (/output token maximum/.test(e.message)) return keep("Stopped after the longest answer allowed, without finishing it.");
    mkdirSync(dir, { recursive: true }); const n = readdirSync(dir).filter((x) => x.startsWith(`${name}.failed-`)).length, why = scrub(e.message.slice(0, 600));
    writeFileSync(join(dir, `${name}.failed-${n + 1}.txt`), `${why}\n`); console.log(`${run} ${name} failed: ${why.slice(0, 300)}`); process.exitCode = 1;
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, run] = process.argv;
  if (cmd === "learn") {
    if (!LANGUAGES.includes(run)) throw new Error(`name one of ${LANGUAGES.join(", ")}`);
    const text = prompts(load(run), seedOf(run)); await Promise.all(Object.entries(ARMS).flatMap(([arm, n]) => Array.from({ length: n }, (_, i) => call(run, `${arm}-${i + 1}`, text[arm]))));
    console.log(`${run}: every call is back`);
  } else if (cmd === "grade") {
    const rows = regrade(); if (process.argv.includes("--json")) console.log(JSON.stringify(rows, null, 2)); else { console.table(rows); console.dir(reading(rows), { depth: 4 }); }
  } else throw new Error("learn or grade");
}
