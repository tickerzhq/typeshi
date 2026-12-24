#!/usr/bin/env node
// One step of the teaching loop. Each step that asks a model runs one agent from .claude/agents, once, and saves its raw answer.
//   node bench/teach/loop.mjs baseline           teacher and learners on version 0, and learners on TypeScript
//   node bench/teach/loop.mjs propose g1a        a proposal for generation 1, attempt a, then the gate
//   node bench/teach/loop.mjs teach g1a          primer, learners, verdict
//   node bench/teach/loop.mjs regrade [--write]  grade every committed raw answer again, offline, against ledger.json
//   node bench/teach/loop.mjs prompt propose|teach|learn <run>   print a prompt without asking
import { mkdirSync, writeFileSync, mkdtempSync, copyFileSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HERE, ROOT, V0, CORPUS, TASKS, read, list, sha, tokens, version, gate, gradeAnswer, score, accepts, drifted } from "./lib.mjs";

const P = JSON.parse(read("protocol.json"));
const has = (f) => { try { return read(f); } catch { return null; } };
const fence = "```";

/** One agent, one turn, from an empty directory: Claude Code gives an agent run inside a repo that repo's AGENTS.md. */
function ask(agent, prompt, out) {
  if (has(`runs/${out}.raw.md`) !== null) throw new Error(`runs/${out}.raw.md exists: a run is never repeated over an old one`);
  const cwd = mkdtempSync(join(tmpdir(), "cold-"));
  mkdirSync(join(cwd, ".claude/agents"), { recursive: true });
  copyFileSync(join(ROOT, `.claude/agents/${agent}.md`), join(cwd, `.claude/agents/${agent}.md`));
  mkdirSync(join(HERE, "runs", out, ".."), { recursive: true });
  return new Promise((ok, no) => {
    const c = spawn("claude", ["-p", "--agent", agent, "--strict-mcp-config", "--setting-sources", "project", "--no-session-persistence", "--output-format", "json"], { cwd, stdio: ["pipe", "pipe", "pipe"] });
    let o = "", e = "";
    c.stdout.on("data", (d) => (o += d)); c.stderr.on("data", (d) => (e += d));
    c.on("close", () => {
      rmSync(cwd, { recursive: true, force: true });
      let r; try { r = JSON.parse(o); } catch { return no(new Error(`${agent}: ${e || o}`.slice(0, 500))); }
      if (r.is_error || r.num_turns !== 1) return no(new Error(`${agent}: ${r.subtype}, ${r.num_turns} turns: ${String(r.result).slice(0, 300)}`));
      writeFileSync(join(HERE, `runs/${out}.prompt.md`), prompt);
      writeFileSync(join(HERE, `runs/${out}.raw.md`), r.result);
      writeFileSync(join(HERE, `runs/${out}.meta.json`), JSON.stringify({ agent, model: "model A", date: new Date().toISOString(), turns: r.num_turns, prompt_sha256: sha(prompt), output_tokens: r.usage.output_tokens, thinking_tokens: r.usage.output_tokens_details?.thinking_tokens ?? null, seconds: Math.round(r.duration_ms / 1000) }, null, 1) + "\n");
      ok(r.result);
    });
    c.stdin.end(prompt);
  });
}

/** A proposal's parts, from the raw reply. */
export function parseProposal(raw) {
  const f = (k) => raw.match(new RegExp(`^${k}: *([\\s\\S]*?)(?=\\n(?:NAME|KIND|CHANGE|WHY|NOTES|THEOREMS):|\\n\`\`\`js\\n|$(?![\\s\\S]))`, "m"))?.[1].trim() ?? "";
  const b = (l) => raw.match(new RegExp(`^\`\`\`${l}\\n([\\s\\S]*?)\\n\`\`\``, "m"))?.[1] ?? null;
  const th = f("THEOREMS");
  return { name: f("NAME"), kind: f("KIND").toLowerCase(), change: f("CHANGE"), why: f("WHY"), notes: f("NOTES"), theorems: /^none/i.test(th) ? [] : th.split(/[\s,]+/).filter(Boolean), code: (b("js") ?? b("javascript") ?? "") + "\n", lean: b("lean") };
}

const learners = (dir) => list(`runs/${dir}`).filter((f) => /^learn-\d+\.raw\.md$/.test(f)).map((f) => read(`runs/${dir}/${f}`));
const primerOf = (dir) => read(`runs/${dir}/primer.raw.md`).trim() + "\n";

/** Everything the raw files say: the versions, their scores and the ledger. No model is asked. */
export function build() {
  const grade = (dir, code, primer) => { const a = learners(dir).map((r) => gradeAnswer(r, code)); return { ...score(a, primer), answers: a.map((x) => ({ ...Object.fromEntries(Object.entries(x.rows).map(([t, r]) => [t, `${r.solved ? "solved" : "failed: " + r.why}, ${r.tokens} tokens`])), ...(x.common ? { common: `${x.common} tokens` } : {}) })) }; };
  const out = { ledger: "typeshi-teach/1", note: "Written by `node bench/teach/loop.mjs regrade --write` from the raw answers in runs/. `previous` is the sha256 of the entry before it.", protocol: sha(read("protocol.json")) };
  if (learners("ts").length) out.typescript = { primer: sha(read("typescript.md")), score: grade("ts", null, read("typescript.md")) };
  let current = { run: "v0", code: V0, kind: "base", name: "typeshi as it is", notes: "", change: "" };
  if (has("runs/v0/primer.raw.md") === null) return { out, current };
  current.score = grade("v0", V0, primerOf("v0"));
  out.version0 = { version: sha(V0), primer: sha(primerOf("v0")), score: current.score };
  out.entries = [];
  const proposals = [];
  for (const dir of list("runs").filter((d) => /^g\d+[a-z]$/.test(d))) {
    const p = parseProposal(read(`runs/${dir}/proposal.raw.md`)), g = gate(p);
    const e = { run: dir, generation: Number(dir.match(/\d+/)[0]), previous: out.entries.length ? sha(JSON.stringify(out.entries.at(-1))) : null, parent: sha(current.code), version: sha(p.code), name: p.name, kind: g.construct ? "construct" : p.kind, change: p.change, why: p.why, gate: g.ok ? { passed: true, programs: CORPUS.length + TASKS.length, lean: g.lean ? p.theorems : null } : { passed: false, why: g.fails.slice(0, 12) } };
    let full = p;
    if (!g.ok) { e.verdict = "rejected"; e.reason = "gate"; }
    else if (has(`runs/${dir}/primer.raw.md`) === null || learners(dir).length < P.learners) {
      e.verdict = "pending"; e.reason = "not taught yet";
    } else {
      const primer = primerOf(dir), s = grade(dir, p.code, primer);
      e.primer = sha(primer); e.score = s; e.parentScore = { solved: current.score.solved, of: current.score.of, tokensPerSolved: current.score.tokensPerSolved, tokensPerSolvedWithPrimer: current.score.tokensPerSolvedWithPrimer };
      const long = s.primerTokens > P.primerTokenCap;
      e.verdict = !long && accepts(s, current.score, P.margin) ? "accepted" : "rejected";
      e.reason = long ? `the primer is ${s.primerTokens} tokens, over the ${P.primerTokenCap} allowed` : `${s.solved} of ${s.of} solved against ${current.score.solved} of ${current.score.of}, ${s.tokensPerSolved} tokens per solved program against ${current.score.tokensPerSolved}`;
      full = { ...p, score: s };
    }
    out.entries.push(e); proposals.push({ ...p, dir, entry: e });
    if (e.verdict === "accepted") current = { ...full, run: dir, history: [...(current.history ?? []), p] };
  }
  out.current = { run: current.run, version: sha(current.code), score: { ...current.score, answers: undefined } };
  return { out, current, proposals };
}

const show = (code, i) => version(code).contract(CORPUS[i].src).trim();
function proposePrompt() {
  const { out, current, proposals } = build();
  const s = current.score, fails = s.answers.flatMap((a) => Object.entries(a).filter(([, v]) => v.startsWith("failed")).map(([, v]) => `- ${v}`));
  const past = proposals.map((p) => `### ${p.entry.verdict}: ${p.name} (${p.kind})\n${p.change}\nReason: ${p.entry.reason}${p.entry.gate.passed ? "" : `\n${p.entry.gate.why.map((w) => `- ${w}`).join("\n")}`}${p.entry.verdict === "rejected" && p.entry.reason === "gate" ? `\nIts module:\n${fence}js\n${p.code.trim()}\n${fence}${p.lean ? `\nIts Lean:\n${fence}lean\n${p.lean}\n${fence}` : ""}` : ""}`);
  return `Redesign this language. It describes counters: programs that read a data file and give one number per day, week or month. Only models write and read it, so it does not have to look like words, or like any language you know. Propose ONE change. One change can be as large as a new surface for the whole program: small respellings have been tried here and gained about 1%.

# What wins

Another model writes a primer (at most ${P.primerTokenCap} tokens) for your version. A fresh model that has never seen the language reads only that primer, then writes ${TASKS.length} programs in one reply, once, with nothing to run. They read CSV or JSON, count rows (some with a filter and a trailing window) or sum over members, and carry facts given word for word (a counts sentence, urls, a clause, dates, names). The compiler and hidden data grade them. ${P.learners} such models are asked.

Your version replaces its parent only if it solves at least as many programs AND uses at least ${P.margin * 100}% fewer tokens (o200k_base, all program text) per solved program. A dense form nobody can write correctly from a short primer loses. Two learners missing one program is enough to lose.

The parent now: ${s.solved} of ${s.of} solved, ${s.tokensPerSolved} tokens per solved program. Its primer was ${s.primerTokens} tokens. The same tasks in plain TypeScript: ${out.typescript.score.solved} of ${out.typescript.score.of}, ${out.typescript.score.tokensPerSolved} tokens per solved program.
${fails.length ? `What its learners got wrong:\n${fails.join("\n")}\n` : "Its learners got nothing wrong.\n"}
# The gate, before anyone is taught

A version is a JavaScript module with two pure functions on strings:
- \`contract(base)\`: a program in base typeshi, in canonical layout, to your version's text.
- \`expand(text)\`: your version's text back to base typeshi. Any layout of base typeshi is fine, it is normalized with print(lex(...)). Throw an Error on text that is not a valid program.

1. For every program in the corpus (the 5 below, 5 more like them, and hidden ones that use the rest of the reference: CSV and JSON, quoted column names, row_limit, monthly and weekly sums, every grade and rights status), expand(contract(p)) must be p, token for token and in the same order, and compile to byte-identical output. It must also hold when blank lines are added around the text and spaces are added at the ends of lines.
2. Broken programs (wrong week day in the sentence, a missing statement, wrong member count) must still be refused with the same error, or be impossible to write: contract may throw on them. It must never turn one into a different valid program.
3. If your text leaves out any string or number of the base program (a default, a derived value, a shared definition, a respelled date), or you call it a construct, it also needs a Lean 4 file that models the construct and proves it loses nothing, for every program of the model, such as \`theorem Change.lossless (r : Rule) : expand (contract r) = r\`. Core Lean only, no imports, no sorry, no warnings (an unused variable is a warning), only the standard axioms, no native_decide. You cannot run it: keep the model and proof small enough to be sure of.

The module runs in a bare JavaScript context: no imports, no node, no eval. These helpers are in scope:
${fence}js
${read("lang.js").trim()}
${fence}

# Base typeshi

${read("reference.md").trim()}

# The parent version

${current.run === "v0" ? "The parent is base typeshi itself." : `The parent is the version made by the changes so far: ${current.history.map((h) => h.name).join(", then ")}. Your module replaces this one whole: it still goes between BASE typeshi and your new text, so keep what you keep of the parent's code.\n${fence}js\n${current.code.trim()}\n${fence}\nNotes for its teacher: ${current.notes}`}

# Corpus programs${current.run === "v0" ? "" : ", base then parent text"}

${[0, 1, 2, 6, 9].map((i) => `${fence}\n${CORPUS[i].src.trim()}\n${fence}${current.run === "v0" ? "" : `\n${fence}\n${show(current.code, i)}\n${fence}`}`).join("\n\n")}

# Past proposals

${past.length ? past.join("\n\n") : "None yet."}

# Your answer

Exactly this, nothing before or after:

NAME: a short name
KIND: syntax, dialect or construct
CHANGE: what changes, in one paragraph
WHY: why it wins, in one or two sentences
NOTES: every rule of the new text that a teacher needs and could miss from the code
THEOREMS: the full names of the Lean theorems, separated by spaces, or none
${fence}js
the whole module
${fence}
${fence}lean
the Lean file, only if one is needed
${fence}
`;
}
/** The same prompt for every version; only the version's own text, module and notes differ. */
function teachPrompt(dir) {
  const p = dir === "v0" ? { code: V0, notes: "", base: true } : parseProposal(read(`runs/${dir}/proposal.raw.md`));
  const form = p.base ? "The text a learner writes is exactly the base form described above." : `The text a learner writes is NOT the base form. This module defines it: \`contract\` turns the base form into the learner's text and \`expand\` reads it back. Learners write the text \`contract\` gives; they never see the base form or the module, so do not mention either.
${fence}js
${read("lang.js").trim()}

${p.code.trim()}
${fence}
Notes from its designer: ${p.notes}`;
  return `Write a primer for a small language that describes counters. A model that has never seen it will read only your primer, then write ${TASKS.length} programs in one reply, once, with no compiler to try them on. It is given each counter's facts in plain English. Its programs read CSV or JSON files, by day, week or month, and count rows (with or without a filter and a trailing window) or sum over members.

Rules for the primer:
- At most ${P.primerTokenCap} tokens (o200k_base). Over that, the version is thrown out. Aim for ${P.primerTokenAim}, about ${P.primerTokenAim * 3.5} characters including examples.
- Teach every form those programs can need, exactly, with at least two whole example programs of your own. Say what is easy to get wrong.
- Call it "the language". Leave out history, praise and anything a learner does not need. Leave out Bureau of Labor Statistics reads and vintages: no program will need them.
- Prefer the shortest program that is correct.

# What the language says (base form)

${read("reference.md").trim()}

# The form learners write

${form}

# Programs in that form

${[0, 1, 9].map((i) => `${fence}\n${show(p.code, i)}\n${fence}`).join("\n\n")}

Write only the primer.
`;
}
const learnPrompt = (primer, what) => `${primer.trim()}

# Your task

Write ${TASKS.length} programs ${what}. You have one try and nothing to run. Every fact must be carried word for word. No comments.

Answer with, for each task, a line \`### NAME\` (the task's name) and then one fenced block holding the whole program. Nothing else.

${read("tasks/tasks.md")}`;

async function learn(dir, prompt) {
  await Promise.all(Array.from({ length: P.learners }, (_, i) => i + 1).filter((k) => has(`runs/${dir}/learn-${k}.raw.md`) === null).map((k) => ask("cold-learner", prompt, `${dir}/learn-${k}`)));
}
const inLang = "in the language above";

async function main([cmd, arg, arg2]) {
  if (cmd !== "prompt") {
    const d = drifted();
    if (d.length) throw new Error(`${d.join(", ")} changed after the protocol was frozen, with no amendment`);
  }
  if (cmd === "baseline") {
    if (has("runs/v0/primer.raw.md") === null) await ask("primer-teacher", teachPrompt("v0"), "v0/primer");
    console.log("primer tokens", tokens(primerOf("v0")));
    await learn("v0", learnPrompt(primerOf("v0"), inLang));
    await learn("ts", learnPrompt(read("typescript.md"), "in TypeScript, as described above"));
  } else if (cmd === "propose") {
    if (!/^g\d+[a-z]$/.test(arg)) throw new Error("name the run, for example g1a");
    await ask("language-proposer", proposePrompt(), `${arg}/proposal`);
    const p = parseProposal(read(`runs/${arg}/proposal.raw.md`));
    console.log(p.name, "|", p.kind, "\n" + p.change, "\n", JSON.stringify(gate(p), null, 1));
    return;
  } else if (cmd === "teach") {
    const p = parseProposal(read(`runs/${arg}/proposal.raw.md`));
    if (!gate(p).ok) throw new Error(`${arg} did not pass the gate`);
    if (has(`runs/${arg}/primer.raw.md`) === null) await ask("primer-teacher", teachPrompt(arg), `${arg}/primer`);
    console.log("primer tokens", tokens(primerOf(arg)));
    if (tokens(primerOf(arg)) <= P.primerTokenCap) await learn(arg, learnPrompt(primerOf(arg), inLang));
  } else if (cmd === "prompt") {
    return console.log(arg === "propose" ? proposePrompt() : arg === "teach" ? teachPrompt(arg2) : learnPrompt(arg2 === "ts" ? read("typescript.md") : primerOf(arg2), inLang));
  } else if (cmd !== "regrade") throw new Error("baseline, propose <run>, teach <run>, regrade [--write] or prompt");
  const text = JSON.stringify(build().out, null, 2) + "\n";
  if (cmd === "regrade" && arg !== "--write") {
    if (text !== has("ledger.json")) { console.error("ledger.json is not what the raw answers give: run `node bench/teach/loop.mjs regrade --write` and look at the difference"); process.exitCode = 1; return; }
    console.log("every raw answer graded again: the ledger is the same");
  } else writeFileSync(join(HERE, "ledger.json"), text);
  const o = JSON.parse(text), line = (n, s) => console.log(`${n.padEnd(26)} ${s.solved}/${s.of} solved  ${s.tokensPerSolved} tokens per solved  (${s.tokensPerSolvedWithPrimer} with the primer)`);
  if (o.typescript) line("TypeScript", o.typescript.score);
  if (o.version0) line("version 0, typeshi", o.version0.score);
  for (const e of o.entries ?? []) e.score ? line(`${e.run} ${e.verdict}`, e.score) : console.log(`${e.run} ${e.verdict}: ${e.reason}`);
}
if (process.argv[1] === new URL(import.meta.url).pathname) await main(process.argv.slice(2));
