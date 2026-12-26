#!/usr/bin/env node
// Makes the training data (data.json).   node bench/train/data.mjs run <folder>
import { appendFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { ROOT, SOLVE } from "../gpu/lib.mjs";
import { FRESH, SETS, SYSTEM, asker, base, fenced } from "../loop/kit.mjs";
const HERE = new URL("./", import.meta.url).pathname, D = JSON.parse(readFileSync(join(HERE, "data.json"), "utf8")), { blocks, tokens } = await import(join(SOLVE, "lib.mjs")), F = "```";

export const SUBJECTS = "a bakery's orders|a bus line with stops|a library of songs|a chess clock|a garden with beds to water|a small bank of piggy banks|a mail room|a ski lift|a hotel laundry|a ship's cargo hold|a school timetable|a vending of tickets|a running race with laps|a weather station|a printer queue|a museum tour|a row of light switches|a warehouse robot arm|a card game without a deck|a board of dominoes|a word puzzle|a secret code|a phone keypad|a text editor with undo|a log file of a web server|a shopping basket with coupons|a gym's membership|a train with wagons|a pipeline of water tanks|a beehive|a stack of plates|a bracket of teams|a survey with answers|a recipe scaled up|a calendar of meetings|a price list with changes|a file tree|a tiny spreadsheet of sums|a chain of shops|a game of tag on a grid|a maze with doors and keys|a traffic light|a queue at a counter|a factory with two machines|a list of friends and introductions|a relay of lamps|a crossword row|a binary counter|a tape with a moving head|a simple stack language|a bracketed list format|a markup of bold and italic|a version of run length coding|a table of league points|a set of intervals on a line|a sliding window of readings|a ledger with corrections|a treasure hunt with clues|a set of rules with priorities|a clock with an alarm|a tournament of rounds|a dice game with bonus rules|a delivery round|a shelf that is sorted again and again".split("|");
export const KINDS = "state that changes over many steps|rules with exceptions and an order of precedence|parsing a small text format|building a formatted text|grouping, ranking and ties|a search for the best choice among few|a simulation on a small grid|matching items in queues|dates, clock times or durations|a small machine that runs instructions|graphs of names with links|windows over time|nested lists or records".split("|");
const example = (t) => `NAME: ${t.id}\nTEXT: ${t.text}\n${F}js\nconst gen = ${t.gen};\nconst edge = ${JSON.stringify(t.edge)};\nconst solve = ${t.solve};\n${F}`;
/** The two examples a writer sees come from the practice set. None of the exam is ever shown. */
export function writePrompt(n) {
  const pick = (xs, k) => xs[(n * k) % xs.length], shown = [SETS.pilot[n % SETS.pilot.length], SETS.pilot[(n * 7 + 3) % SETS.pilot.length]].filter((t) => !/\b(div|byText|N)\b/.test(`${t.gen}${t.solve}`));
  return `Write one new programming task with its solution. It tests whether a programmer follows several interacting rules exactly.

The input and the answer are plain JSON: lists, records, texts, whole numbers, true, false, null. No fractions anywhere.
Subject: ${pick(SUBJECTS, 13)}. Kind: ${pick(KINDS, 5)}. Difficulty: ${["three rules, one of them easy to miss", "four or five rules that affect each other", "two rules, but a tricky order of events"][n % 3]}.

- The text says everything: what the input is, every rule, what happens at the limits, on ties and on empty input, and what is returned. 60 to 170 words. A reader who has only the text must get every answer right.
- \`gen(d)\` returns one random input, small (at most about 12 items), and hits all the rules often. \`d\` has \`d.int(a, b)\` with both ends included, \`d.pick(list)\`, \`d.list(least, most, (i) => item)\`, \`d.shuffle(list)\` and \`d.chance(p)\`. Never use Math.random or Date.
- \`edge\` is a list of 2 to 5 inputs at the limits.
- \`solve(input)\` returns the right answer in plain JavaScript, 5 to 40 lines. No libraries. It always ends.

${shown.map((t, i) => `Example ${i + 1}, for the form only:\n${example(t)}`).join("\n\n")}

Answer in exactly that form, with a NAME of one or two lowercase words joined by "-", and nothing else.`;
}
/** The model likes typeset characters. They mean the same as the plain ones. */
const PLAIN = { "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2014": "-", "\u2212": "-", "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u00a0": " ", "\u202f": " ", "\u2009": " ", "\u2007": " ", "\u200b": "", "\u2026": "...", "\u00d7": "*", "\u2264": "<=", "\u2265": ">=", "\u2260": "!=", "\u2192": "->", "\u2208": "in", "\u2022": "-", "\u00f7": "/" };
export const plain = (s) => s.replace(/[^\x00-\x7f]/g, (c) => PLAIN[c] ?? c);
export function parseTask(answer) {
  const raw = plain(answer.replace(/\r/g, "")), name = raw.match(/^[#*\s]*NAME[:*\s]*`?"?([A-Za-z][A-Za-z0-9 _-]{1,40}?)"?`?[*\s]*$/m)?.[1].trim().toLowerCase().replace(/[ _]+/g, "-");
  // One block, or several in a row, or none: the code begins where `gen` does.
  const blocks = [...raw.matchAll(/^\s*```(?:js|javascript|JS)?[ \t]*\n([\s\S]*?)\n\s*```/gm)].map((m) => m[1]), at = raw.search(/^\s*(?:const|let|function)\s+gen\b/m);
  const text = raw.slice(0, blocks.length ? raw.search(/^\s*```/m) : Math.max(at, 0)).match(/^[#*\s]*TEXT[:*]*\s*([\s\S]*)$/m)?.[1]?.trim(), code = blocks.length ? blocks.join("\n") : at < 0 ? null : raw.slice(at).replace(/^\s*(?:EDGES?|SOLVE|GEN)[:*]*\s*$/gm, "").trim();
  if (!name || !text || !code) return { why: `not in the form, no ${[!name && "name", !text && "text", !code && "code"].filter(Boolean).join(", ")}` };
  if (/[^\x00-\x7f]/.test(text + code)) return { why: "characters beyond ASCII" };
  if (/Math\.random|\bDate\b|require|import|process|globalThis/.test(code)) return { why: "uses what it may not" };
  const words = text.split(/\s+/).length; if (words < 35 || words > 300) return { why: "text too short or too long" };
  if (!/\b(gen)\b/.test(code) || !/\bedge\b/.test(code) || !/\bsolve\b/.test(code)) return { why: "a part is missing" };
  return { name, text, code };
}
const grams = (s, n = 4) => { const w = s.toLowerCase().match(/[a-z]+/g) ?? []; return new Set(w.map((_, i) => w.slice(i, i + n).join(" ")).slice(0, -n + 1)); };
const KNOWN = [...FRESH, ...SETS.held].map((t) => ({ id: t.id, g: grams(t.text) }));
const TABOO = /\b(parking|auction|bowling|snake|mastermind|knight|thermostat|heater|conveyor|loan|debt|roman|seats? to parties|patients?|doctor|riffle|outline|proposal|settle up)\b/i;
/** Whether a written task is too near one of the exam's, or of the tasks earlier tests used. */
export const near = (text) => { if (TABOO.test(text)) return "a subject of the exam"; const g = grams(text); for (const k of KNOWN) { let n = 0; for (const x of g) n += k.g.has(x); if (n / Math.min(g.size, k.g.size) > 0.08) return `wording of ${k.id}`; } return null; };

/** bench/solve's learner prompt for a task that is data: { name, text, cases }. */
export function learnPrompt(v, t) {
  const drawn = t.cases.slice(30, 62).filter((c) => c[1] !== null).sort((a, b) => JSON.stringify(a).length - JSON.stringify(b).length), ex = [drawn[Math.floor(drawn.length * 0.35)], drawn[Math.floor(drawn.length * 0.6)]].filter(Boolean);
  return `${v.primer}\n\n# Three worked programs\n\n${SETS.lessons.map((l) => `## ${l.id}\n${l.text}\n${F}\n${v.lessons[l.id].trim()}\n${F}`).join("\n\n")}

# Your task

Write 1 programs ${v.source === null ? "in TypeScript, as described above" : "in the language above"}. You have one try and nothing to run. Each program is run on about 60 inputs you do not see, edge cases included, and counts only if every answer is right. Each task gives its rules and two examples as input => output. "null" in a task is the empty value, records are written {"key": value}, and all numbers are whole.

Answer with, for each task, a line \`### name\` (the task's name) and then one fenced block holding the whole program. Nothing else.

## ${t.name}\n${t.text}\n${ex.map(([i, o]) => `${JSON.stringify(i)} => ${JSON.stringify(o)}`).join("\n")}
`;
}
export const programOf = (name, r) => (r.finish === "length" ? undefined : blocks(fenced(name, r.text))[name]);

let busy = 0; const line = [];
/** Code a model wrote runs only here: bubblewrap, no network, no home, the grader alone and read-only. */
export async function boxed(jobs) {
  if (busy >= Math.max(1, availableParallelism())) await new Promise((ok) => line.push(ok)); busy++;
  try {
    const ro = (a, b) => ["--ro-bind", a, b], c = spawn("bwrap", ["--unshare-all", "--die-with-parent", "--new-session", "--clearenv", "--setenv", "PATH", "/usr/bin:/bin", ...["/usr", "/bin", "/lib", "/lib64"].flatMap((p) => ["--ro-bind-try", p, p]), "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp",
      ...ro(realpathSync(process.execPath), "/node"), ...ro(SOLVE, "/w/bench/solve"), ...ro(realpathSync(join(ROOT, "site/node_modules/gpt-tokenizer")), "/w/site/node_modules/gpt-tokenizer"), ...ro(join(HERE, "worker.mjs"), "/w/bench/train/worker.mjs"), "--chdir", "/tmp", "--", "/node", "--no-warnings", "/w/bench/train/worker.mjs"], { stdio: ["pipe", "pipe", "ignore"] });
    return await new Promise((ok, no) => { let o = ""; const t = setTimeout(() => c.kill("SIGKILL"), 240_000); c.stdout.setEncoding("utf8").on("data", (d) => (o += d)); c.stdin.on("error", () => {}); c.on("error", no); c.on("close", (code) => { clearTimeout(t); if (code === 0) ok(JSON.parse(o)); else no(new Error("the box failed")); }); c.stdin.end(JSON.stringify(jobs)); });
  } finally { busy--; line.shift()?.(); }
}
const safely = (jobs, or) => boxed(jobs).catch(() => jobs.map(() => or));

async function run(dir) {
  mkdirSync(dir, { recursive: true }); for (const f of ["tasks", "tries", "refused"]) writeFileSync(join(dir, `${f}.jsonl`), ""); const ask = asker(D.cap_usd), t0 = Date.now(), ts = base("ts"), tock = base("g1b"), why = {}, count = { asked: 0, valid: 0, agreed: 0, ts: 0, tock: 0, both: 0 }, names = new Set();
  const save = (f, x) => appendFileSync(join(dir, f), JSON.stringify(x) + "\n"), miss = (w) => { const k = w.split(":")[0]; why[k] = (why[k] ?? 0) + 1; }, late = () => Date.now() - t0 > D.minutes * 60000;
  const model = (effort) => ({ ...D.writer, extra: { reasoning_effort: effort } }), sampling = D.sampling;
  /** Some tries at a task in one language. The right programs. */
  async function tries(t, lang, v, n, effort) {
    const got = (await Promise.all(Array.from({ length: n }, () => ask(model(effort), SYSTEM, learnPrompt(v, t), sampling).catch(() => null)))).filter(Boolean), ps = got.map((r) => programOf(t.name, r)), g = await safely(ps.map((p) => ({ source: v.source, program: p ?? "", cases: t.cases })), { solved: false, why: "the box failed" });
    g.forEach((r, i) => save("tries.jsonl", { task: t.id, lang, effort, solved: r.solved, why: r.why ?? null, tokens: r.tokens ?? 0, program: ps[i] ?? null }));
    return ps.filter((_, i) => g[i].solved);
  }
  async function one(n) {
    if (late()) return; count.asked++;
    let r; try { r = await ask(model(n % 2 ? "medium" : "low"), "You write programming tasks and their exact solutions.", writePrompt(n), sampling); } catch (e) { return miss(e.message.slice(0, 40)); }
    const p = parseTask(r.text); if (p.why) { save("refused.jsonl", { n, why: p.why, finish: r.finish, text: r.text }); return miss(p.why); } const no = near(`${p.name} ${p.text}`); if (no) return miss(no.replace(/ of .*/, "")); 
    const [m] = await safely([{ make: p.code, seed: 1000 + n }], { why: "the box failed" }); if (m.why) return miss(m.why); count.valid++;
    const name = names.has(p.name) ? `${p.name}-${n}` : p.name; names.add(name); const t = { id: `t${n}`, name, text: p.text, cases: m.cases };
    // Neither language decides alone which tasks stay: both get the same tries, and one right program in either keeps the task.
    const both = async (lang, v) => { const low = await tries(t, lang, v, D.tries, "low"); return low.length ? low : tries(t, lang, v, D.tries_medium, "medium"); }, [a, b] = await Promise.all([both("ts", ts), both("tock", tock)]);
    if (!a.length && !b.length) return miss("no other program agrees with its solution"); count.agreed++; count.ts += a.length > 0; count.tock += b.length > 0;
    save("tasks.jsonl", { ...t, code: p.code, right: { ts: a.length, tock: b.length } }); if (a.length && b.length) count.both++;
  }
  const tick = setInterval(() => console.log(`${Math.round((Date.now() - t0) / 60000)}m ${ask.spent().toFixed(2)} USD ${JSON.stringify(count)}`), 120_000);
  // Forty tasks at a time, so one that is begun is soon finished.
  let next = D.first + D.asks * Number(process.env.BATCH ?? 0); const end = next + D.asks; await Promise.all(Array.from({ length: 40 }, async () => { while (next < end) await one(next++).catch((e) => miss(e.message.slice(0, 60))); }));
  clearInterval(tick); ask.end(); writeFileSync(join(dir, "summary.json"), JSON.stringify({ protocol: D.protocol, ...count, usd: +ask.spent().toFixed(4), minutes: Math.round((Date.now() - t0) / 60000), refused: why }, null, 1) + "\n");
  for (const f of ["tasks", "tries", "refused"]) writeFileSync(join(dir, `${f}.jsonl.gz`), gzipSync(readFileSync(join(dir, `${f}.jsonl`)))); console.log(JSON.stringify({ ...count, usd: ask.spent() }), why);
}
if (process.argv[1] === new URL(import.meta.url).pathname) await run(process.argv[3]);
