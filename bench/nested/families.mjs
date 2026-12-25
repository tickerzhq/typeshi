#!/usr/bin/env node
// The wordless languages with grammar, in front of models from other companies. What they see is what bench/nested/runs holds, one question at a time.
//   node bench/nested/families.mjs jobs <jobs.json>   writes every question of the stage in families.json
//   node bench/nested/families.mjs grade [--json]     no model: grades every saved answer again
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { execute, same, veil, wordless } from "../wordless/run.mjs";
import { rng } from "../wordless/world.mjs";
import { meanings, prompts, readInvention, seedOf } from "./run.mjs";
import { held, hidden, NESTED } from "./world.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), N = held.length;
export const plan = JSON.parse(readFileSync(join(HERE, "families.json"), "utf8"));
export const FILE = join(HERE, "families.jsonl.gz");
const loaded = new Map();
export function language(run) {
  if (!loaded.has(run)) {
    const world = run.split("-")[0], inv = readInvention(readFileSync(join(HERE, "runs", run, "invent.raw.md"), "utf8"), world), v = veil(inv, seedOf(run));
    loaded.set(run, { world, inv, v, want: meanings(inv, world).hide, seen: new Map(), text: prompts(inv, world, seedOf(run)) });
  }
  return loaded.get(run);
}
/** One question to a prompt. What the learner sees before it, and the block it is asked about, are cut from the first learners' prompt. */
export function single(full, q) {
  const [see, rest] = full.split("\n\nNow the other way round."), block = rest.slice(rest.indexOf("\n\n(1)\n"), rest.indexOf("\n\nEnd with one json")).split(/\n\n\(\d+\)\n/)[q];
  return `${see}\n\nNow the other way round. Write one program in the same notation that does this to every list, not only the ones shown. Parts can go inside other parts, further than any program above does.\n\n${block}\n\nEnd with one json code block: an array that holds your one program as a string. Only symbols that appear above in programs. Always give your best guess.`;
}
export function jobs(stage = plan.stage) {
  const s = plan.stages[stage], runs = s.languages ?? plan.languages, models = plan.models.filter((m) => !s.models || s.models.includes(m.name)), questions = s.questions ?? held.map((_, k) => k + 1), list = [], text = {};
  // Learner by learner, so a run cut short by its cap holds whole rounds of every arm.
  for (let n = 1; n <= Math.max(...Object.values(s.arms)); n++) for (const run of runs) for (const q of questions) for (const [arm, most] of Object.entries(s.arms)) for (const m of models) if (n <= (s.one_learner_an_arm?.includes(m.name) ? 1 : most)) {
    text[`${run}/${arm}/${q}`] ??= single(language(run).text[arm], q); list.push({ model: m.name, prompt: `${run}/${arm}/${q}`, learner: n });
  }
  return { cap_usd: s.cap_usd, temperature: plan.temperature, models, prompts: text, jobs: list };
}
/** The answer is the last fenced block that is a JSON array. Without one, the last array in the text. The same rule in every arm. */
export function readAnswer(raw) {
  const array = (t) => { try { const a = JSON.parse(t); return Array.isArray(a) ? a : null; } catch { /* floor: not an array, so the next candidate is tried */ return null; } };
  for (const b of [...raw.matchAll(/```[a-z]*\s*\n([\s\S]*?)```/g)].reverse()) { const a = array(b[1]); if (a) return a; }
  for (let i = raw.lastIndexOf("["); i >= 0; i = i ? raw.lastIndexOf("[", i - 1) : -1) for (let j = raw.lastIndexOf("]"); j > i; j = raw.lastIndexOf("]", j - 1)) { const a = array(raw.slice(i, j + 1)); if (a?.every((x) => typeof x === "string") && a.length) return a; }
  return [];
}
/** Each program is run by itself where running them together does not finish, so an endless one costs only its own question. */
export const grade = (run, arm, raw) => gradeList(run, arm, readAnswer(raw));
export function gradeList(run, arm, list) {
  const L = language(run), wrote = Array.from({ length: N }, (_, k) => (typeof list[k] !== "string" ? "" : arm === "source" ? list[k] : L.v.show(list[k])));
  const id = (k) => `${k} ${wrote[k]}`, open = wrote.map((_, k) => k).filter((k) => wordless(wrote[k]) && !L.seen.has(id(k)));
  const go = (ks) => { const out = execute(L.inv.source, ks.flatMap((k) => hidden(k).map((l) => [wrote[k], l]))); let at = 0; for (const k of ks) { const did = hidden(k).map(() => out[at++]); L.seen.set(id(k), same(did, L.want[k])); } };
  if (open.length) try { go(open); } catch { for (const k of open) try { go([k]); } catch { /* floor: a program that does not finish is wrong */ L.seen.set(id(k), false); } }
  return { ok: wrote.map((p, k) => wordless(p) && L.seen.get(id(k))), answered: wrote.filter(Boolean).length };
}
export const answers = () => existsSync(FILE) ? gunzipSync(readFileSync(FILE)).toString("utf8").trim().split("\n").map((l) => JSON.parse(l)) : [];
export function rows(list = answers()) {
  const seen = list.filter((a) => "text" in a).map((a) => { const [run, arm, q] = a.prompt.split("/"), mine = readAnswer(a.text)[0], g = gradeList(run, arm, Array.from({ length: +q }, (_, k) => (k === q - 1 ? mine : null))); return { model: a.model, run, arm, q: +q, learner: a.learner, cut: a.finish === "max_tokens", tokens: a.tokens_out, wrote: g.answered > 0, ok: g.ok[q - 1] === true }; });
  const id = (r) => JSON.stringify([r.model, r.run, r.arm, 100 + r.q, r.learner]);
  return seen.sort((a, b) => (id(a) < id(b) ? -1 : 1));
}
const share = (xs) => xs.filter((x) => x.ok).length / xs.length, count = (xs) => `${xs.filter((x) => x.ok).length} of ${xs.length}`;
/** Question by question, how much oftener one arm is right than the other, and how often flipping those gaps at random gives a sum at least as large. */
export function flipped(a, b, turns = 20000) {
  const cell = (xs) => Map.groupBy(xs, (x) => `${x.run} ${x.q}`), A = cell(a), B = cell(b), gaps = [...A.keys()].filter((k) => B.has(k)).map((k) => share(A.get(k)) - share(B.get(k))), real = Math.abs(gaps.reduce((s, g) => s + g, 0)), r = rng(1); let as = 1;
  for (let t = 0; t < turns; t++) if (Math.abs(gaps.reduce((s, g) => s + (r() < 0.5 ? g : -g), 0)) >= real - 1e-9) as++;
  return as / (turns + 1);
}
// Questions of the given languages that a line of plain steps can answer (bench/test/nested.test.mjs). Added after the run, to read the score, not to give the verdict.
const PLAIN = [3, 4, 8], needsForms = (x) => !(x.run.startsWith("given") && PLAIN.includes(x.q));
export function verdict(list = rows()) {
  return [...new Set(list.map((x) => x.model))].map((model) => {
    const [veiled, jumbled, scrambled, source] = ["veiled", "jumbled", "scrambled", "source"].map((arm) => list.filter((x) => x.model === model && x.arm === arm)), p = { jumbled: flipped(veiled, jumbled), scrambled: flipped(veiled, scrambled) }, [hardVeiled, hardJumbled, hardScrambled, hardSource] = [veiled, jumbled, scrambled, source].map((xs) => xs.filter(needsForms));
    const learned = share(veiled) > share(jumbled) && share(veiled) > share(scrambled) && p.jumbled < 0.01 && p.scrambled < 0.01;
    return { model, veiled: count(veiled), jumbled: count(jumbled), scrambled: count(scrambled), source: count(source), new_combinations: count(veiled.filter((x) => x.run.startsWith("given") && x.q > NESTED)), cut: `${list.filter((x) => x.model === model && x.cut).length} of ${list.filter((x) => x.model === model).length}`, p,
      afterwards: { needs_forms: { veiled: count(hardVeiled), jumbled: count(hardJumbled), scrambled: count(hardScrambled), source: count(hardSource), p: flipped(hardVeiled, hardJumbled) } },
      says: share(source) < 0.25 ? "too weak: it cannot use the languages with the rulebook either" : !learned ? "not shown to learn the grammar" : share(veiled) >= share(source) / 2 ? "learns the grammar" : "learns some of the grammar" };
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, out] = process.argv;
  if (cmd === "jobs") { const j = jobs(); writeFileSync(out, JSON.stringify(j)); console.log(`${plan.stage}: ${j.jobs.length} questions, at most ${j.cap_usd} USD`); }
  else if (cmd === "grade") { const r = rows(out && out !== "--json" ? readFileSync(out, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : answers()); if (process.argv.includes("--json")) console.log(JSON.stringify({ verdict: verdict(r), rows: r }, null, 1)); else { const by = Map.groupBy(r, (x) => `${x.model} ${x.run} ${x.arm}`); console.table([...by].map(([what, xs]) => ({ what, solved: count(xs), wrote: xs.filter((x) => x.wrote).length, cut: xs.filter((x) => x.cut).length, tokens: Math.round(xs.reduce((s, x) => s + x.tokens, 0) / xs.length) }))); if (r.some((x) => x.arm === "jumbled")) console.table(verdict(r).map(({ p, afterwards: a, ...v }) => ({ ...v, "needs forms": a.needs_forms.veiled, "p of those": a.needs_forms.p.toFixed(4), "p jumbled": p.jumbled.toFixed(4), "p scrambled": p.scrambled.toFixed(4) }))); } }
  else throw new Error("jobs <file> or grade [file] [--json]");
}
