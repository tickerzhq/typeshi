#!/usr/bin/env node
// The wordless languages with grammar, in front of models from other companies. The prompts are the ones bench/nested/runs holds.
//   node bench/nested/families.mjs jobs <jobs.json>   writes every question of the stage in families.json
//   node bench/nested/families.mjs grade [--json]     no model: grades every saved answer again
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { execute, same, veil, wordless } from "../wordless/run.mjs";
import { rng, shuffle } from "../wordless/world.mjs";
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
export function jobs(stage = plan.stage) {
  const s = plan.stages[stage], runs = s.languages ?? plan.languages, list = [], text = {};
  // Learner by learner, so a run cut short by its cap holds whole rounds of every arm.
  for (let n = 1; n <= Math.max(...Object.values(s.arms)); n++) for (const run of runs) for (const [arm, most] of Object.entries(s.arms)) if (n <= most) for (const m of plan.models) {
    text[`${run}/${arm}`] = language(run).text[arm]; list.push({ model: m.name, prompt: `${run}/${arm}`, learner: n });
  }
  return { cap_usd: s.cap_usd, temperature: plan.temperature, models: plan.models, prompts: text, jobs: list };
}
/** The answer is the last fenced block that is a JSON array. Without one, the last array in the text. The same rule in every arm. */
export function readAnswer(raw) {
  const array = (t) => { try { const a = JSON.parse(t); return Array.isArray(a) ? a : null; } catch { /* floor: not an array, so the next candidate is tried */ return null; } };
  for (const b of [...raw.matchAll(/```[a-z]*\s*\n([\s\S]*?)```/g)].reverse()) { const a = array(b[1]); if (a) return a; }
  for (let i = raw.lastIndexOf("["); i >= 0; i = i ? raw.lastIndexOf("[", i - 1) : -1) for (let j = raw.lastIndexOf("]"); j > i; j = raw.lastIndexOf("]", j - 1)) { const a = array(raw.slice(i, j + 1)); if (a?.every((x) => typeof x === "string") && a.length) return a; }
  return [];
}
/** Each program is run by itself where running them together does not finish, so an endless one costs only its own question. */
export function grade(run, arm, raw) {
  const L = language(run), list = readAnswer(raw), wrote = Array.from({ length: N }, (_, k) => (typeof list[k] !== "string" ? "" : arm === "source" ? list[k] : L.v.show(list[k])));
  const id = (k) => `${k} ${wrote[k]}`, open = wrote.map((_, k) => k).filter((k) => wordless(wrote[k]) && !L.seen.has(id(k)));
  const go = (ks) => { const out = execute(L.inv.source, ks.flatMap((k) => hidden(k).map((l) => [wrote[k], l]))); let at = 0; for (const k of ks) { const did = hidden(k).map(() => out[at++]); L.seen.set(id(k), same(did, L.want[k])); } };
  if (open.length) try { go(open); } catch { for (const k of open) try { go([k]); } catch { /* floor: a program that does not finish is wrong */ L.seen.set(id(k), false); } }
  return { ok: wrote.map((p, k) => wordless(p) && L.seen.get(id(k))), answered: wrote.filter(Boolean).length };
}
export const answers = () => existsSync(FILE) ? gunzipSync(readFileSync(FILE)).toString("utf8").trim().split("\n").map((l) => JSON.parse(l)) : [];
export function rows(list = answers()) {
  return list.filter((a) => "text" in a).map((a) => { const [run, arm] = a.prompt.split("/"), g = grade(run, arm, a.text); return { model: a.model, run, arm, learner: a.learner, finish: a.finish, tokens: a.tokens_out, answered: g.answered, ok: g.ok.map(Number).join("") }; })
    .sort((a, b) => (JSON.stringify([a.model, a.run, a.arm, 100 + a.learner]) < JSON.stringify([b.model, b.run, b.arm, 100 + b.learner]) ? -1 : 1));
}
const ones = (s) => [...s].filter((c) => c === "1").length;
/** How often shuffling the arm labels inside each language gives a mean gap at least as large, either way. */
export function permuted(a, b, turns = 20000) {
  const groups = plan.languages.map((r) => [a.filter((x) => x.run === r).map((x) => ones(x.ok)), b.filter((x) => x.run === r).map((x) => ones(x.ok))]).filter(([x, y]) => x.length && y.length), mean = (x) => x.reduce((s, v) => s + v, 0) / x.length;
  const gap = (gs) => gs.reduce((s, [x, y]) => s + mean(x) - mean(y), 0), real = Math.abs(gap(groups)), r = rng(1); let as = 1;
  for (let t = 0; t < turns; t++) if (Math.abs(gap(groups.map(([x, y]) => { const all = shuffle([...x, ...y], r); return [all.slice(0, x.length), all.slice(x.length)]; }))) >= real - 1e-9) as++;
  return as / (turns + 1);
}
export function verdict(list = rows()) {
  return plan.models.map(({ name }) => {
    const of = (arm) => list.filter((x) => x.model === name && x.arm === arm), share = (xs) => xs.reduce((s, x) => s + ones(x.ok), 0) / (xs.length * N), count = (xs) => `${xs.reduce((s, x) => s + ones(x.ok), 0)} of ${xs.length * N}`;
    const [veiled, jumbled, scrambled, source] = ["veiled", "jumbled", "scrambled", "source"].map(of), given = veiled.filter((x) => x.run.startsWith("given"));
    const p = { jumbled: permuted(veiled, jumbled), scrambled: permuted(veiled, scrambled) };
    const learned = share(veiled) > share(jumbled) && share(veiled) > share(scrambled) && p.jumbled < 0.01 && p.scrambled < 0.01;
    return { model: name, veiled: count(veiled), jumbled: count(jumbled), scrambled: count(scrambled), source: count(source), new_combinations: `${given.reduce((s, x) => s + ones(x.ok.slice(NESTED)), 0)} of ${given.length * (N - NESTED)}`, p,
      says: share(source) < 0.25 ? "cannot use the languages even with the rulebook, so nothing is known" : !learned ? "not shown to learn the grammar" : share(veiled) >= share(source) / 2 ? "learns the grammar" : "learns some of the grammar" };
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, out] = process.argv;
  if (cmd === "jobs") { const j = jobs(); writeFileSync(out, JSON.stringify(j)); console.log(`${plan.stage}: ${j.jobs.length} questions, at most ${j.cap_usd} USD`); }
  else if (cmd === "grade") { const r = rows(out && out !== "--json" ? readFileSync(out, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : answers()); if (process.argv.includes("--json")) console.log(JSON.stringify({ verdict: verdict(r), rows: r }, null, 1)); else { console.table(r); if (r.some((x) => x.arm === "jumbled")) console.table(verdict(r).map(({ p, ...v }) => ({ ...v, "p jumbled": p.jumbled.toFixed(4), "p scrambled": p.scrambled.toFixed(4) }))); } }
  else throw new Error("jobs <file> or grade [file] [--json]");
}
