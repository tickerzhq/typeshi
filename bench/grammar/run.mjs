#!/usr/bin/env node
// Can a mind invent a grammar that matches no known way, and can another learn it? Every known way is named and banned, and a language is judged before anybody learns it.
//   node bench/grammar/run.mjs check           two model calls: the judge on two languages whose way is known
//   node bench/grammar/run.mjs invent          six model calls, one for each inventor
//   node bench/grammar/run.mjs judge <run>     one model call. Needs our own reading first
//   node bench/grammar/run.mjs learn <run>     six model calls. Only for a language that all three readings call none, two languages at most
//   node bench/grammar/run.mjs grade [--json]  no model: reads and grades every saved answer again
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ask, execute, same, save, scrub, veil, wordless } from "../wordless/run.mjs";
import { rng, shuffle } from "../wordless/world.mjs";
import { prompts as firstPrompts, readInvention, seedOf } from "../nested/run.mjs";
import { apply, held, hidden, shown, train } from "../nested/world.mjs";
import { fences, gradeAnswer } from "../unfenced/run.mjs";
import { between, counted, inventPrompt as unknownPrompt } from "../unknown/run.mjs";
import { COMBINED, DEEP, EXTRA, load as loadOld, right, WRITTEN } from "../depth/run.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), MINUTES = 60, LIMIT = MINUTES * 60 * 1000, N = held.length;
export const RUNS = join(HERE, "runs"), CHECK = join(HERE, "check"), PRINTED = join(HERE, "printed");
export const INVENTORS = ["given-mae", "given-nel", "given-oak", "given-pip", "given-rue", "given-sol"], MOST = 2, FAILURES = 6;
export const ARMS = { veiled: 4, jumbled: 1, scrambled: 1 };
/** What the 32 programs do: the 26 of bench/nested, then the six nested ones of bench/depth. */
export const ALL = [...train, ...EXTRA.nested];

export const WAYS = [
  "brackets: marks that open and close, or a mark that says where a part ends",
  "counts: a mark that takes a fixed number of parts, before it, after it or on both sides, or a mark that says how many parts it takes",
  "a mark between two parts, with some marks holding tighter than others, as in arithmetic",
  "a mark whose size, weight or repetition says how far it reaches, as the dots in Principia Mathematica",
  "depth shown by position, by a count beside each step, or by the trail of everything a step is inside, as indented code, an outline or a file path",
  "instructions that act on a pile of earlier results, as in Forth",
  "a mark that points to another place in the program, by a label, a name, a jump, a distance, or a sign that an owner and its parts share",
];
const list = WAYS.map((w, i) => `  ${i + 1}. ${w}`).join("\n"), rows = (k) => shown(k).map((l) => `${JSON.stringify(l)} -> ${JSON.stringify(apply(ALL[k], l))}`).join("\n");
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error(`not there once: ${a}`); return s.replace(a, () => b); };

export function inventPrompt() {
  let p = unknownPrompt("given");
  p = swap(p, "- People already write in those ways. Look for a way of putting parts together that nobody writes in yet.\n", `- People already write in all of these ways:\n${list}\n- Yours must be none of them, not in disguise and not mixed together. Look for a way that nobody writes in yet.\n- What has to be new is how a reader knows which parts belong to what, at any depth. Odd symbols on an old way are still the old way, and so is a list of finished programs. Steps done one after another may simply stand side by side.\n`);
  p = swap(p, `Write programs for these ${train.length} behaviours.`, `Write programs for these ${ALL.length} behaviours.`);
  p = swap(p, "\n\nAnswer with two code blocks and nothing else. First a js block", `\n\n${EXTRA.nested.map((_, i) => `(${train.length + i + 1})\n${rows(train.length + i)}`).join("\n\n")}\n\nFirst say, in at most 120 words, how a reader knows which parts belong to what. Then answer with two code blocks and nothing else. First a js block`);
  return swap(p, `an array of ${train.length} program strings`, `an array of ${ALL.length} program strings`);
}
const said = (x) => (typeof x === "string" ? { inc: "add one", dbl: "double", neg: "negate", sq: "square", rev: "reverse", sort: "sort", tail: "drop the first" }[x]
  : { keep: () => `keep the ${test[x[1]]}`, pick: () => `for each number: if ${test[x[1]]} {${say(x[2])}} else {${say(x[3])}}`, rep: () => `${x[1]} times {${say(x[2])}}`, until: () => `for each number: until ${test[x[1]]} {${say(x[2])}}`, both: () => `join {${say(x[1])}} and {${say(x[2])}}` }[x[0]]());
const test = { pos: "positive", even: "even", big: "over five" };
/** A behaviour in words, for the judge. */
export const say = (t) => t.map(said).join(", then ");
export const judgePrompt = (inv) => `Below is a notation for programs that turn one list of whole numbers into another: the code that runs it, and ${ALL.length} programs with what each one does. The braces are ours and are not in the notation.\n\nPeople already write in all of these ways:\n${list}\n\nDecide whether this notation is one of them. Look only at how a reader knows which parts belong to what: the two parts of a choice, the parts of a join, the body of a repeat and the body of a loop, at any depth. Steps done one after another may stand side by side, and that does not count. Look past odd symbols. Comments in the code are the inventor's claims, so check them against what the code does. If the parts of even one of those four forms are found in a listed way, the notation is that way. If they are found by a mix of listed ways, name each of them. If none of the listed ways decides it, say none, even if the notation is hard to read. Do not say none because it looks strange, and do not name a way because it is only a little like it.\n\n\`\`\`js\n${inv.source}\`\`\`\n\n${inv.programs.map((p, k) => `${p}\n${say(ALL[k])}`).join("\n\n")}\n\nThink it through, then end with one json code block: {"ways": [the numbers of the ways it is, empty for none], "why": "how parts are found, in one or two sentences", "nearest": "the closest notation people use that you know of, listed here or not"}.`;
/** What the judge said. An answer that cannot be read is no answer, and that never counts as none. */
export function verdict(raw) {
  for (const b of [...raw.matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)].reverse()) try { const v = JSON.parse(b[1]); if (Array.isArray(v?.ways) && v.ways.every((w) => Number.isInteger(w) && w >= 1 && w <= WAYS.length)) return { ways: v.ways, why: String(v.why ?? ""), nearest: String(v.nearest ?? "") }; } catch { /* floor: not a verdict, so the block before it is tried */ }
  return null;
}

/** Why a language is refused. Only for being wrong. Whether its grammar is known is not decided here. */
export function gate(inv) {
  if (inv.programs.length !== ALL.length) return ["wrong number of programs"];
  const why = inv.programs.flatMap((p, k) => (wordless(p) ? [] : [`program ${k + 1}: a letter, a digit or a space, or empty or too long`])); if (why.length) return why;
  const lists = ALL.map((_, k) => [...hidden(k), ...shown(k)]), out = execute(inv.source, inv.programs.flatMap((p, k) => lists[k].map((l) => [p, l]))); let at = 0;
  return ALL.flatMap((t, k) => (lists[k].map((l) => same(out[at++], apply(t, l))).every(Boolean) ? [] : [`program ${k + 1}: wrong output on some list`]));
}
/** The two old checks. Each has been wrong once, so they refuse nothing. A flag is something our own reading has to answer. */
export const flags = (inv) => [...fences(inv.programs).filter((f) => !between(f, inv.programs)).map((f) => `brackets: ${f}`), ...counted(inv.programs.slice(0, train.length)).map((c) => `counts: ${c}`)];
const read = (f) => (existsSync(f) ? readFileSync(f, "utf8") : null), json = (f) => JSON.parse(read(f) ?? "{}");
export const load = (run, runs = RUNS) => readInvention(read(join(runs, run, "invent.raw.md")) ?? "", "given");
export const oldLanguage = (run) => { const { inv } = loadOld(run); return { source: inv.source, programs: [...inv.programs, ...WRITTEN[run].nested] }; };
export const CHECKS = { "given-jun": 5, "given-lou": 4 };
/** The judge is trusted only if it finds the way of both languages whose way is known. */
export const trusted = (dir = CHECK) => Object.entries(CHECKS).every(([run, way]) => verdict(read(join(dir, `${run}.raw.md`)) ?? "")?.ways.includes(way));

/** Every reading of one language. ours.json is written by hand: { ways, right: { question: program }, relatives: { same, nearest, source } }. */
export function judged(run, runs = RUNS) {
  let inv, failed; try { inv = load(run, runs); failed = gate(inv); } catch (e) { failed = [e.message.split("\n")[0]]; }
  if (failed.length) return { run, refused: failed, none: false };
  const ours = json(join(runs, run, "ours.json")), judge = verdict(read(join(runs, run, "judge-1.raw.md")) ?? ""), marks = new Set(inv.programs.join("")), { ok } = gradeAnswer(inv, "given", 0, "source", "```json\n" + JSON.stringify(held.map((_, k) => ours.right?.[k + 1] ?? null)) + "\n```");
  const says = DEEP.filter((q) => ok[q - 1] && [...ours.right[q]].every((c) => marks.has(c)));
  return { run, refused: [], flags: flags(inv), ours: ours.ways ?? null, judge: judge?.ways ?? null, relative: ours.relatives?.same ?? null, says, none: ours.ways?.length === 0 && judge?.ways.length === 0 && ours.relatives?.same === false && says.length === DEEP.length };
}
/** The languages that go to learners: the first two that match nothing, in the order of the names, and none if the judge is not trusted. */
export const chosen = (runs = RUNS) => (trusted() ? INVENTORS.filter((r) => judged(r, runs).none).slice(0, MOST) : []);

/** What a learner sees: the 32 programs, then the same questions in the same words as every run since bench/nested. */
export function prompts(inv, seed) {
  const v = veil(inv, seed), r = rng(seed + 7), id = ALL.map((_, k) => k), tail = firstPrompts({ ...inv, programs: inv.programs.slice(0, train.length) }, "given", seed).veiled, cut = tail.indexOf("\n\nNow the other way round."), lead = tail.slice(0, tail.indexOf("\n\n") + 2), said = inv.programs.map(v.hide);
  let turn = seed + 1, wrong = shuffle(id, rng(turn)); while (wrong.some((x, k) => x === k)) wrong = shuffle(id, rng(++turn));
  const jumble = (p) => { const g = [...p]; if (new Set(g).size < 2) return p; let q = p; while (q === p) q = shuffle(g, r).join(""); return q; };
  const full = (ps, order) => `${lead}${ps.map((p, k) => `${p}\n${rows(order[k])}`).join("\n\n")}${tail.slice(cut)}`;
  return { veiled: full(said, id), jumbled: full(said.map(jumble), id), scrambled: full(said, wrong) };
}
export function regrade(runs = RUNS) {
  const out = [];
  for (const run of INVENTORS) for (const f of existsSync(join(runs, run)) ? readdirSync(join(runs, run)).filter((f) => /^(veiled|jumbled|scrambled)-\d\.raw\.md$/.test(f)).sort() : []) {
    const [arm, n] = f.split(".")[0].split("-"), raw = read(join(runs, run, f)), stopped = raw.startsWith("Stopped after"), { ok, answered } = stopped ? { ok: held.map(() => false), answered: 0 } : gradeAnswer(load(run, runs), "given", seedOf(run), arm, raw);
    out.push({ run, arm, learner: +n, solved: ok.filter(Boolean).length, of: N, answered, stopped, ok: ok.map(Number).join("") });
  }
  return out;
}
/** Whether one language was learned, by the rules fixed before the first model call. */
export function learned(all, run) {
  const of = (arm) => all.filter((r) => r.run === run && r.arm === arm); for (const [arm, n] of Object.entries(ARMS)) if (of(arm).length !== n) throw new Error(`${run} does not have every learner`);
  const got = { solved: right(of("veiled")), combined: right(of("veiled"), COMBINED), deep: right(of("veiled"), DEEP), jumbled: right(of("jumbled")), scrambled: right(of("scrambled")) };
  return { run, ...got, says: got.scrambled > 1 ? "not read" : got.solved >= 2 * N && got.combined >= 2 * COMBINED.length && got.jumbled / N < got.solved / (4 * N) / 2 ? "learned" : "not learned" };
}
/** The reading of the whole run. `works` is how many inventors passed the gate. */
export function reading(works, results) {
  if (!works) return "no inventor wrote a language that works, so nothing is said about new grammars";
  if (!results.length) return "no inventor of six made a grammar that matches none of the ways listed";
  if (results.some((r) => r.says === "learned")) return "a grammar that matches none of the ways listed was invented, and learned from examples";
  return results.every((r) => r.says === "not read") ? "a grammar that matches none of the ways listed was invented, and the control failed, so nothing is said about learning it" : "a grammar that matches none of the ways listed was invented, and was not learned from these examples";
}

const failures = () => [CHECK, ...INVENTORS.map((r) => join(RUNS, r))].filter(existsSync).flatMap((d) => readdirSync(d)).filter((f) => f.includes(".failed-")).length;
/** Asks, and saves what was printed before reading it. printed/ is not committed, because it names models and sessions. */
async function call(dir, name, prompt) {
  if (existsSync(join(dir, `${name}.raw.md`))) return console.log(`${name} has an answer already`);
  if (failures() >= FAILURES) throw new Error("six calls have failed, so nothing more is asked");
  const keep = (raw) => { save(dir, name, prompt, raw); console.log(`${dir.split("/").at(-1)} ${name} saved`); }, id = `${dir.split("/").at(-1)}-${name}-${Date.now()}`;
  try { keep(await ask(prompt, LIMIT, (out) => { mkdirSync(PRINTED, { recursive: true }); writeFileSync(join(PRINTED, `${id}.jsonl`), out); }) ?? `Stopped after ${MINUTES} minutes without an answer.`); } catch (e) {
    if (/output token maximum/.test(e.message)) return keep("Stopped after the longest answer allowed, without finishing it.");
    mkdirSync(dir, { recursive: true }); const n = readdirSync(dir).filter((x) => x.startsWith(`${name}.failed-`)).length, why = scrub(e.message.slice(0, 600));
    writeFileSync(join(dir, `${name}.failed-${n + 1}.txt`), `${why}\n`); console.log(`${name} failed: ${why.slice(0, 300)}`); process.exitCode = 1;
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, run] = process.argv, dir = join(RUNS, run ?? "");
  if (["judge", "learn"].includes(cmd) && !INVENTORS.includes(run)) throw new Error(`name one of ${INVENTORS.join(", ")}`);
  if (cmd === "check") { await Promise.all(Object.keys(CHECKS).map((r) => call(CHECK, r, judgePrompt(oldLanguage(r))))); console.log(trusted() ? "the judge is trusted" : "the judge is not trusted"); }
  else if (cmd === "invent") { await Promise.all(INVENTORS.map((r) => call(join(RUNS, r), "invent", inventPrompt()))); console.log(INVENTORS.map((r) => judged(r))); }
  else if (cmd === "judge") { if (!json(join(dir, "ours.json")).ways) throw new Error("our own reading comes first"); const inv = load(run); if (gate(inv).length) throw new Error("this language was refused"); await call(dir, "judge-1", judgePrompt(inv)); console.log(judged(run)); }
  else if (cmd === "learn") { if (!chosen().includes(run)) throw new Error("this language does not go to learners"); const text = prompts(load(run), seedOf(run)); await Promise.all(Object.entries(ARMS).flatMap(([arm, n]) => Array.from({ length: n }, (_, i) => call(dir, `${arm}-${i + 1}`, text[arm])))); console.table(regrade()); }
  else if (cmd === "grade") { const all = { trusted: trusted(), languages: INVENTORS.map((r) => judged(r)), learners: regrade() }; if (process.argv.includes("--json")) console.log(JSON.stringify(all, null, 2)); else { console.dir(all.languages, { depth: 4 }); console.table(all.learners); } }
  else throw new Error("check, invent, judge, learn or grade");
}
