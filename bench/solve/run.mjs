#!/usr/bin/env node
// One step of the experiment. Steps that ask a model save its raw answer before anything is graded.
//   node bench/solve/run.mjs teach <version>        a primer for v0 or a proposal that passed the gate
//   node bench/solve/run.mjs pilot <version> <n>    learner n of a version on the pilot set (ts is TypeScript)
//   node bench/solve/run.mjs propose <run>          a proposal, for example g1a, then the gate
//   node bench/solve/run.mjs held                   every arm on the held-out set, once
//   node bench/solve/run.mjs regrade [--write]      grade every raw answer again, offline, against results.json
//   node bench/solve/run.mjs lean [--write]     check the Lean files of the proposals, against lean.json
//   node bench/solve/run.mjs freeze              hash every file the score depends on, once
//   node bench/solve/run.mjs prompt <kind> <run>    print a prompt without asking
// SOLVE_LEARNER names the learners' model for the claude command; the others use its default.
import { mkdirSync, writeFileSync, mkdtempSync, copyFileSync, rmSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HERE, SETS, read, has, list, sha, tokens, examples, blocks, blocksFirst, grade } from "./lib.mjs";
import { rng, dice } from "./tasks/kit.mjs";
import { summary } from "./stats.mjs";

export const P = JSON.parse(read("protocol.json"));
const fence = "```";
const LESSONS = SETS.lessons;

/** One agent, one turn, from an empty directory with no tools, as bench/teach does it. */
function ask(agent, prompt, out) {
  if (has(`runs/${out}.raw.md`)) throw new Error(`runs/${out}.raw.md exists: a run is never repeated over an old one`);
  const learner = agent === "cold-learner", cwd = mkdtempSync(join(tmpdir(), "cold-"));
  if (learner && !process.env.SOLVE_LEARNER) throw new Error("set SOLVE_LEARNER");
  mkdirSync(join(cwd, ".claude/agents"), { recursive: true });
  copyFileSync(join(HERE, `../../.claude/agents/${agent}.md`), join(cwd, `.claude/agents/${agent}.md`));
  mkdirSync(join(HERE, "runs", out, ".."), { recursive: true });
  return new Promise((ok) => {
    const c = spawn("claude", ["-p", "--agent", agent, ...(learner ? ["--model", process.env.SOLVE_LEARNER, ...(P.learnersThink ? [] : ["--effort", "low"])] : []), "--strict-mcp-config", "--setting-sources", "project", "--no-session-persistence", "--output-format", "json"], { cwd, env: learner && !P.learnersThink ? { ...process.env, CLAUDE_CODE_DISABLE_THINKING: "1", MAX_THINKING_TOKENS: "0" } : process.env, stdio: ["pipe", "pipe", "pipe"] });
    let o = "", e = "";
    c.stdout.on("data", (d) => (o += d)); c.stderr.on("data", (d) => (e += d));
    c.on("close", () => {
      rmSync(cwd, { recursive: true, force: true });
      let r = null; try { r = JSON.parse(o); } catch { /* kept below as a failed call */ }
      const thought = learner && !P.learnersThink && r?.usage?.output_tokens_details?.thinking_tokens > 0, clean = r && !r.is_error && r.num_turns === 1 && !thought, meta = { agent, model: learner ? "model B" : "model A", date: new Date().toISOString(), turns: r?.num_turns ?? null,  prompt_sha256: sha(prompt), output_tokens: r?.usage?.output_tokens ?? null, thinking_tokens: r?.usage?.output_tokens_details?.thinking_tokens ?? null, seconds: r ? Math.round(r.duration_ms / 1000) : null };
      const save = (name, x) => writeFileSync(join(HERE, `runs/${name}`), x);
      if (!clean) { const n = list(`runs/${join(out, "..")}`).filter((f) => f.endsWith(".failed.json")).length + 1; save(`${out}.${n}.failed.json`, JSON.stringify({ ...meta, ...(thought ? { refused: "it thought, and learners were not to" } : {}), why: String(r?.result ?? (e || o)) }, null, 1) + "\n"); console.error(`${out}: the call failed: ${String(r?.result ?? (e || o)).slice(0, 300)}`); return ok(null); }
      save(`${out}.prompt.md`, prompt); save(`${out}.raw.md`, r.result); save(`${out}.meta.json`, JSON.stringify(meta, null, 1) + "\n");
      console.log(`${out}: ${meta.output_tokens} tokens out, ${meta.seconds}s`); ok(r.result);
    });
    c.stdin.end(prompt);
  });
}
/** Every model call made so far, failed ones included. */
export const calls = () => list("runs").flatMap((d) => list(`runs/${d}`)).filter((f) => /\.(meta|failed)\.json$/.test(f)).length;

export function parseProposal(raw) {
  const f = (k) => raw.match(new RegExp(`^${k}: *([\\s\\S]*?)(?=\\n(?:NAME|CHANGE|WHY|NOTES|THEOREM):|\\n#|\\n\`\`\`|$(?![\\s\\S]))`, "m"))?.[1].trim() ?? "";
  const b = (l) => raw.match(new RegExp(`^\`\`\`${l}\\n([\\s\\S]*?)\\n\`\`\``, "m"))?.[1] ?? null;
  return { name: f("NAME"), change: f("CHANGE"), why: f("WHY"), notes: f("NOTES"), theorem: f("THEOREM"), source: (b("js") ?? b("javascript") ?? "") + "\n", lean: b("lean"), lessons: blocks(raw) };
}
const V0 = { source: read("core.js"), notes: "", lessons: blocks(read("lessons.core.md")) };
export const versionOf = (v) => (v === "ts" ? { source: null, notes: "", lessons: blocks(read("lessons.ts.md")) } : v === "v0" ? V0 : v === "notes" ? { ...V0, lessons: blocks(read("lessons.notes.md")) } : parseProposal(read(`runs/${v}/proposal.raw.md`)));
/** A version is taught only if its interpreter loads, refuses what is not a program, and runs its own three lessons right on every hidden input. */
export function gate(v) {
  const why = [];
  const rows = grade(LESSONS, v.lessons, v.source);
  for (const t of LESSONS) if (!rows[t.id].solved) why.push(`the lesson ${t.id}: ${rows[t.id].why}`);
  const junk = { junk: "@@ ) this is not ( a program" };
  const r = grade([{ id: "junk", gen: () => 0, edge: [], solve: () => 0 }], junk, v.source).junk;
  if (!/stopped/.test(r.why ?? "")) why.push("text that is not a program does not stop with an error");
  return why;
}
const lessonText = (programs) => LESSONS.map((t) => `## ${t.id}\n${t.text}\n${fence}\n${programs[t.id].trim()}\n${fence}`).join("\n\n");
const lang = (v) => (v === "ts" ? read("typescript.md").trim() : v === "notes" ? `${lang("v0")}\n\n${read("notes.md").trim()}` : read(`runs/${v}/primer.raw.md`).trim());
/** The control: every piece of code in the primer and the lessons keeps its words and its length, but the words change places. */
export function scramble(text) {
  const d = dice(rng(4242)), inFence = [], inline = [], F = /^```[^\n]*\n([\s\S]*?)\n```/gm, I = /`([^`\n]+)`/g;
  const parts = (s) => s.match(/\s+|"(?:[^"\\\n]|\\.)*"|\w+|[^\w\s]/g) ?? [];
  const outer = (s, f) => { let o = "", at = 0; for (const m of s.matchAll(F)) { o += f(s.slice(at, m.index)) + m[0]; at = m.index + m[0].length; } return o + f(s.slice(at)); };
  text.replace(F, (_, b) => { inFence.push(...parts(b).filter((x) => x.trim())); return _; });
  outer(text, (s) => { s.replace(I, (_, b) => { inline.push(...parts(b).filter((x) => x.trim())); return _; }); return s; });
  const a = d.shuffle(inFence), b = d.shuffle(inline), swap = (s, pool) => parts(s).map((x) => (x.trim() ? pool.pop() : x)).reduce((o, x) => o + (/\w$/.test(o) && /^\w/.test(x) ? " " : "") + x, "");
  return outer(text, (s) => s.replace(I, (_, x) => "`" + swap(x, b) + "`")).replace(F, (m, x) => m.replace(x, () => swap(x, a)));
}
export function learnPrompt(arm, set) {
  const v = arm === "scrambled" ? held().at(-1) : arm;
  let taught = `${lang(v)}\n\n# Three worked programs\n\n${lessonText(versionOf(v).lessons)}`;
  if (arm === "scrambled") taught = scramble(taught);
  const tasks = SETS[set];
  return `${taught}

# Your task

Write ${tasks.length} programs ${arm === "ts" ? "in TypeScript, as described above" : "in the language above"}. You have one try and nothing to run. Each program is run on about 60 inputs you do not see, edge cases included, and counts only if every answer is right. Each task gives its rules and two examples as input => output. "null" in a task is the empty value, records are written {"key": value}, and all numbers are whole.

Answer with, for each task, a line \`### name\` (the task's name) and then one fenced block holding the whole program. Nothing else.

${tasks.map((t) => `## ${t.id}\n${t.text}\n${examples(t).map(([i, o]) => `${JSON.stringify(i)} => ${JSON.stringify(o)}`).join("\n")}`).join("\n\n")}
`;
}
/** The same prompt for every version: only the interpreter, notes and lessons differ. */
function teachPrompt(v) {
  const { source, notes, lessons } = versionOf(v);
  return `Write a primer for a small programming language. A model that has never seen it will read only your primer and the three programs below, then write ${P.heldTasks} programs in one reply, once, with nothing to run them on. The programs are general: state carried across many steps, grouping and ordering, parsing and building text, dates, searches, simulations, with many edge cases. A program counts only if it is right on every hidden input.

Rules for the primer:
- At most ${P.primerTokenCap} tokens (o200k_base), about ${P.primerTokenCap * 3} characters. Over that, the version is thrown out.
- Teach the whole language exactly: every form, every built-in with its arguments and result, what stops a program with an error, and how the parts are used together on problems like those. Say what is easy to get wrong.
- Call it "the language". Leave out history, praise and anything a writer of programs does not need. The three programs are shown right after your primer, so do not repeat them.
- Check every piece of code you write against the interpreter by hand.

# The interpreter

It is JavaScript: \`run(program, input)\` returns the answer or throws. Learners never see it, so do not mention it.
${fence}js
${source.trim()}
${fence}
${notes ? `\nNotes from its designer:\n${notes}\n` : ""}
# The three programs

${lessonText(lessons)}

Write only the primer.
`;
}
const pilotRows = (v, set = "pilot") => list(`runs/${v}`).filter((f) => f.startsWith(`${set}-`) && f.endsWith(".raw.md")).map((f) => ({ file: f, answer: blocks(read(`runs/${v}/${f}`)), rows: grade(SETS[set], blocks(read(`runs/${v}/${f}`)), versionOf(v).source) }));
const attempts = () => list("runs").filter((d) => /^g\d[a-z]$/.test(d) && has(`runs/${d}/proposal.raw.md`));
/** Generations that passed the gate and were taught, in order. */
export const held = () => attempts().filter((d) => has(`runs/${d}/primer.raw.md`) && tokens(lang(d)) <= P.primerTokenCap);
function proposePrompt(run) {
  const past = attempts().filter((d) => d !== run), parent = held().filter((d) => d !== run).at(-1) ?? "v0", v = versionOf(parent), rows = pilotRows(parent);
  const lines = SETS.pilot.map((t) => `- ${t.id} (${t.kind}): ${rows.map((r) => (r.rows[t.id].solved ? "solved" : `failed, ${r.rows[t.id].why}`)).join("; ")}`);
  const failed = SETS.pilot.filter((t) => !rows.at(-1).rows[t.id].solved && rows.at(-1).answer[t.id]).slice(0, P.failuresShown);
  const history = past.map((d) => { const p = versionOf(d), g = gate(p), over = has(`runs/${d}/primer.raw.md`) && !held().includes(d); return `### ${p.name}\n${p.change}\n${g.length ? `Refused at the gate:\n${g.map((x) => `- ${x}`).join("\n")}\nIts whole answer:\n${read(`runs/${d}/proposal.raw.md`)}` : over ? `Passed the gate, then thrown out before any learner saw it: the primer that taught it took ${tokens(lang(d))} tokens, over the ${P.primerTokenCap} allowed. There was too much in it to teach. Its whole answer:\n${read(`runs/${d}/proposal.raw.md`)}` : `Passed the gate. Its learner solved ${pilotRows(d).map((r) => Object.values(r.rows).filter((x) => x.solved).length).join(", ")} of ${SETS.pilot.length} practice tasks.`}`; });
  return `Redesign this programming language so that a model which learns it solves MORE PROBLEMS CORRECTLY. Only models write and read it, so it does not have to look like any language you know, and it does not have to be short. You may change anything: the meaning of what is there, new constructs, new built-ins, what is an error and what is repaired, how a program is laid out, the whole model of computation. A new spelling alone will not help.

# What wins

Another model writes a primer (at most ${P.primerTokenCap} tokens) for your version. A small model that has never seen the language reads only that primer and three worked programs, then writes ${P.heldTasks} programs in one reply, once, with nothing to run. It cannot think first: it writes each program straight down, from the first word to the last, and never goes back. The tasks are hidden from you. They are general: state carried across steps, conditions, composition, parsing, ordering, dates, search, simulation, many rules and edge cases each, described in a paragraph of English with two examples. A program counts only if it is right on all of about 65 hidden inputs. The score is the number of programs that count. Tokens are reported and do not decide.

So think about WHY a careful but small model gets such a program wrong, and what a language could do so that the mistake is impossible, is caught, or is never needed. Do not build in a solution to one of the practice tasks below: the hidden tasks are different ones.

# The language now

${parent === "v0" ? "It is the starting core." : `It is the result of the changes so far: ${past.filter((d) => held().includes(d)).map((d) => versionOf(d).name).join(", then ")}.`} This JavaScript is the whole definition: \`run(program, input)\` returns the answer or throws. Input and answer are plain JSON values, numbers are whole.
${fence}js
${v.source.trim()}
${fence}
${v.notes ? `\nNotes from its designer:\n${v.notes}\n` : ""}
Its primer:

${fence}${fence}
${lang(parent)}
${fence}${fence}

# How its learner did on the practice tasks

Solved ${rows.map((r) => Object.values(r.rows).filter((x) => x.solved).length).join(", ")} of ${SETS.pilot.length}.
${lines.join("\n")}

${failed.map((t) => `A practice task it failed (${rows.at(-1).rows[t.id].why}):\n${t.text}\n${fence}\n${rows.at(-1).answer[t.id].trim()}\n${fence}`).join("\n\n")}

# The gate

Your answer replaces the whole interpreter. It runs in a bare JavaScript context: no imports, no node, no eval, no Function. Keep a step limit so every program ends. It must throw on text that is not a program. Your three programs below must give the right answer on every hidden input. You cannot run anything, so trace your code by hand; one bug and the version is thrown out. Keep what you do not need to change as it is.

The three programs to write in your version, ideally showing off what is new:

${LESSONS.map((t) => `## ${t.id}\n${t.text}`).join("\n\n")}

If one new construct has a law worth proving (for example that it equals the loop it replaces, for every list), add a Lean 4 file that models it and proves the law: core Lean, no imports, no sorry, at most about 40 lines. It is optional, it is checked and reported, and it does not decide the gate.
${history.length ? `\n# Proposals so far\n\n${history.join("\n\n")}\n` : ""}
# Your answer

Exactly this, nothing before or after:

NAME: a short name
CHANGE: what changes, in one paragraph
WHY: which mistakes it prevents and how
NOTES: every rule a teacher needs and could miss from the code
THEOREM: the name of the Lean theorem, or none
${fence}js
the whole interpreter, defining run(program, input)
${fence}
### podium
${fence}
the program
${fence}
### gate
${fence}
the program
${fence}
### unpack
${fence}
the program
${fence}
${fence}lean
the Lean file, only if there is one
${fence}
`;
}
/** The proposals' Lean files: no error, no warning, no sorry, and the theorem rests on the standard axioms only. */
function lean() {
  const o = {};
  for (const d of attempts()) {
    const p = versionOf(d); if (!p.lean) continue;
    const dir = mkdtempSync(join(tmpdir(), "lean-"));
    writeFileSync(join(dir, "C.lean"), `${p.lean}\n#print axioms ${p.theorem}\n`);
    const r = spawnSync(process.env.LEAN ?? "lean", ["C.lean"], { cwd: dir, encoding: "utf8" }); rmSync(dir, { recursive: true, force: true });
    if (r.error) throw r.error;
    const said = (r.stdout + r.stderr).trim(), ax = said.match(/depends on axioms: \[(.*)\]/)?.[1].split(/,\s*/) ?? (/does not depend on any axioms/.test(said) ? [] : null);
    const ok = r.status === 0 && !/warning|error/.test(said) && ax !== null && ax.every((a) => ["propext", "Quot.sound", "Classical.choice"].includes(a));
    o[d] = { theorem: p.theorem, holds: ok, ...(ok ? { axioms: ax } : { why: said.slice(0, 500) }) };
  }
  return o;
}
const armsOf = () => ["ts", "v0", ...(has("notes.md") ? ["notes"] : []), ...held(), "scrambled"];

/** Everything the raw files say. No model is asked. */
export function build() {
  const out = { results: P.protocol, note: "Written by `node bench/solve/run.mjs regrade --write` from the raw answers in runs/.", calls: calls(), hard: [], pilot: {}, proposals: {}, arms: {} };
  for (const r of pilotRows("v0", "hard")) { const m = JSON.parse(read(`runs/v0/${r.file.replace(".raw.md", ".meta.json")}`)); out.hard.push({ learner: r.file.split(".")[0], model: m.model, thinking: m.thinking ?? "off", solved: Object.values(r.rows).filter((x) => x.solved).length, of: SETS.hard.length, rows: r.rows }); }
  for (const v of ["ts", "v0", ...held()]) for (const [i, r] of pilotRows(v).entries()) (out.pilot[v] ??= []).push({ learner: i + 1, solved: Object.values(r.rows).filter((x) => x.solved).length, of: SETS.pilot.length, rows: r.rows });
  for (const d of attempts()) { const p = versionOf(d), g = gate(p); out.proposals[d] = { name: p.name, change: p.change, source: sha(p.source), gate: g.length ? g : "passed", theorem: p.lean ? p.theorem : null, ...(has(`runs/${d}/primer.raw.md`) ? { primerTokens: tokens(lang(d)), taught: held().includes(d) ? "within the cap" : `thrown out: over the cap of ${P.primerTokenCap}` } : {}) }; }
  const before = {};
  for (const arm of armsOf()) {
    const files = list(`runs/${arm}`).filter((f) => /^held-\d\.raw\.md$/.test(f)); if (!files.length) continue;
    const source = versionOf(arm === "scrambled" ? held().at(-1) : arm).source;
    const learners = files.map((f) => grade(SETS.held, blocks(read(`runs/${arm}/${f}`)), source));
    const first = files.map((f, i) => { const raw = read(`runs/${arm}/${f}`), x = blocksFirst(raw), y = blocks(raw); return SETS.held.every((t) => x[t.id]?.trim() === y[t.id]?.trim()) ? learners[i] : grade(SETS.held, x, source); });
    const all = learners.flatMap((r) => Object.values(r)), solved = all.filter((r) => r.solved).length, written = all.reduce((n, r) => n + r.tokens, 0);
    out.arms[arm] = { solved, of: all.length, perLearner: learners.map((r) => Object.values(r).filter((x) => x.solved).length), programTokens: written, tokensPerSolved: solved ? +(written / solved).toFixed(1) : null, tokensPerProgram: +(written / all.length).toFixed(1), primerTokens: arm === "scrambled" ? null : tokens(lang(arm)), firstGrading: first.map((r) => Object.values(r).filter((x) => x.solved).length), learners };
    before[arm] = { learners: first };
  }
  if (Object.keys(out.arms).length > 1) { out.comparisons = summary(out.arms, held(), P); out.firstGrading = { note: "The first grading lost 12 programs of one answer to a fault in its parser (amendments.json). This is the primary comparison as it stood then.", ...summary(before, held(), P)[0] }; }
  return out;
}
function table(o) {
  for (const h of o.hard) console.log(`first pilot set, ${h.model}, thinking ${h.thinking}: ${h.solved}/${h.of}`);
  for (const [v, rs] of Object.entries(o.pilot)) console.log(`pilot ${v.padEnd(10)} ${rs.map((r) => `${r.solved}/${r.of}`).join("  ")}`);
  for (const [v, p] of Object.entries(o.proposals)) console.log(`${v} ${p.name}: ${p.gate === "passed" ? `passed the gate${p.taught ? `, primer ${p.primerTokens} tokens, ${p.taught}` : ""}` : p.gate.join("; ")}`);
  for (const [v, a] of Object.entries(o.arms)) console.log(`held  ${v.padEnd(10)} ${a.solved}/${a.of}  (${a.perLearner.join(", ")})  ${a.tokensPerProgram} tokens a program, ${a.tokensPerSolved} per solved`);
  for (const c of o.comparisons ?? []) console.log(`${c.what}: ${c.difference > 0 ? "+" : ""}${c.difference} programs, p = ${c.p}`);
  if (o.firstGrading) console.log(`the primary comparison before the parser was fixed: ${o.firstGrading.difference > 0 ? "+" : ""}${o.firstGrading.difference} programs, p = ${o.firstGrading.p}`);
  console.log(`${o.calls} model calls`);
}
export const drifted = () => { const { files: am, added } = has("amendments.json") ? JSON.parse(read("amendments.json")) : { files: {}, added: {} }; return Object.entries({ ...P.frozen, ...added }).filter(([f, h]) => sha(read(f)) !== (am[f] ? (am[f].was === h ? am[f].now : null) : h)).map(([f]) => f); };

async function main([cmd, a, b]) {
  if (cmd === "prompt") return console.log(a === "propose" ? proposePrompt(b) : a === "teach" ? teachPrompt(b) : learnPrompt(b, a));
  if (cmd === "budget") return console.log(calls());
  if (cmd === "freeze") {
    if (P.frozen) throw new Error("frozen already");
    const files = ["core.js", "lib.mjs", "stats.mjs", "run.mjs", "typescript.md", "lessons.core.md", "lessons.ts.md", "tasks/kit.mjs", "tasks/lessons.mjs", "tasks/pilot.mjs", "tasks/hard.mjs", "tasks/held.mjs", "runs/v0/primer.raw.md", "../../.claude/agents/cold-learner.md", "../../.claude/agents/primer-teacher.md", "../../.claude/agents/language-proposer.md"];
    return writeFileSync(join(HERE, "protocol.json"), JSON.stringify({ ...P, frozen: Object.fromEntries(files.map((f) => [f, sha(read(f))])) }, null, 2) + "\n");
  }
  if (cmd === "lean") { const o = JSON.stringify(lean(), null, 1) + "\n"; console.log(o); if (a === "--write") writeFileSync(join(HERE, "lean.json"), o); else if (o !== read("lean.json")) { console.error("lean.json is not what Lean says"); process.exitCode = 1; } return; }
  const d = drifted(); if (d.length) throw new Error(`${d.join(", ")} changed after the protocol was frozen, with no amendment`);
  if (cmd !== "regrade" && calls() >= P.callCap) throw new Error(`${P.callCap} model calls are spent`);
  if (cmd === "teach") { if (a !== "v0" && gate(versionOf(a)).length) throw new Error(`${a} did not pass the gate`); await ask("primer-teacher", teachPrompt(a), `${a}/primer`); console.log("primer tokens", tokens(lang(a))); return; }
  if (cmd === "pilot") { await ask("cold-learner", learnPrompt(a, "pilot"), `${a}/pilot-${b}`); return console.log(Object.fromEntries(Object.entries(pilotRows(a).at(-1).rows).map(([k, r]) => [k, r.solved ? `solved, ${r.tokens}` : `${r.why}, ${r.tokens}`]))); }
  if (cmd === "propose") { await ask("language-proposer", proposePrompt(a), `${a}/proposal`); const p = versionOf(a); return console.log(p.name, "\n", p.change, "\n", p.why, "\ngate:", gate(p)); }
  if (cmd === "held") {
    if (!P.frozen) throw new Error("freeze the protocol first");
    // Learner 1 of every arm, then learner 2 of every arm, three at a time, so no arm runs at its own time of day.
    const queue = Array.from({ length: P.learners }, (_, i) => i + 1).flatMap((n) => armsOf().map((arm) => [arm, n])).filter(([arm, n]) => !has(`runs/${arm}/held-${n}.raw.md`));
    let stop = false;
    await Promise.all([1, 2, 3].map(async () => { while (queue.length && !stop) { if (calls() >= P.callCap) { stop = true; break; } const [arm, n] = queue.shift(); if ((await ask("cold-learner", learnPrompt(arm, "held"), `${arm}/held-${n}`)) === null) stop = true; } }));
    return;
  }
  if (cmd !== "regrade") throw new Error("teach, pilot, propose, held, regrade or prompt");
  const o = build(), text = JSON.stringify(o, null, 1) + "\n";
  table(o);
  if (a === "--write") writeFileSync(join(HERE, "results.json"), text);
  else if (text !== read("results.json")) { console.error("results.json is not what the raw answers give"); process.exitCode = 1; } else console.log("every raw answer graded again: the same results");
}
if (process.argv[1] === new URL(import.meta.url).pathname) await main(process.argv.slice(2));
