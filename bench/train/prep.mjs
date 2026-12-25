#!/usr/bin/env node
// Turns the tasks of data.mjs into what the GPU job needs.   node bench/train/prep.mjs <data folder> <job folder>
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { FRESH, SYSTEM, base, prompt, sha } from "../loop/kit.mjs";
import { learnPrompt } from "./data.mjs";
const HERE = new URL("./", import.meta.url).pathname, T = JSON.parse(readFileSync(join(HERE, "train.json"), "utf8"));
const V = { tock: base("g1b"), ts: base("ts") }, read = (f) => gunzipSync(readFileSync(f)).toString().trim().split("\n").map((l) => JSON.parse(l));
/** One task in six is held out, by its id alone, so nothing about its difficulty decides. */
export const heldOut = (id) => parseInt(sha(`held out ${id}`).slice(0, 8), 16) % T.held_out_one_in === 0;
export function split(tasks, tries) {
  const right = {}; for (const r of tries) if (r.solved) ((right[r.task] ??= { ts: [], tock: [] })[r.lang]).push(r.program.trim());
  const both = tasks.filter((t) => right[t.id]?.ts.length && right[t.id]?.tock.length), train = both.filter((t) => !heldOut(t.id)), rows = { tock: [], ts: [] };
  for (const t of train) { const xs = Object.fromEntries(["tock", "ts"].map((l) => [l, [...new Set(right[t.id][l])]])), n = Math.min(T.programs_a_task, xs.tock.length, xs.ts.length); for (const l of ["tock", "ts"]) for (const p of xs[l].slice(0, n)) rows[l].push({ task: t.id, prompt: [{ role: "system", content: SYSTEM }, { role: "user", content: learnPrompt(V[l], t) }], completion: [{ role: "assistant", content: `### ${t.name}\n\`\`\`\n${p}\n\`\`\`` }] }); }
  // Held-out tasks need no right program in either language: only that two TypeScript programs agreed on them, as every kept task did.
  return { train, held: tasks.filter((t) => heldOut(t.id)), rows };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [data, out] = process.argv.slice(2), { train, held, rows } = split(read(join(data, "tasks.jsonl.gz")), read(join(data, "tries.jsonl.gz"))); mkdirSync(out, { recursive: true });
  const lines = (f, xs) => writeFileSync(join(out, f), xs.map((x) => JSON.stringify(x)).join("\n") + "\n");
  for (const l of ["tock", "ts"]) { lines(`train-${l}.jsonl`, rows[l]); lines(`exam-${l}.jsonl`, [...held.map((t) => ({ set: "new", task: t.id, name: t.name, system: SYSTEM, text: learnPrompt(V[l], t) })), ...FRESH.map((t) => ({ set: "fresh", task: t.id, name: t.id, system: SYSTEM, text: prompt(V[l], t.id) }))]); }
  for (const f of ["aws_job.py", "train.py", "ask.py", "train.json"]) copyFileSync(join(HERE, f), join(out, f));
  console.log(JSON.stringify({ tasksTrained: train.length, programsEach: rows.tock.length, heldOut: held.length, fresh: FRESH.length }));
}
