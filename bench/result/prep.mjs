#!/usr/bin/env node
// Writes what the job trains on and is examined on.   node bench/result/prep.mjs <folder>
// The tasks, the split and the prompts are round two's of bench/train, word for word.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
process.env.ROUND = "2";
const { split } = await import("../train/prep.mjs"), { learnPrompt } = await import("../train/data.mjs"), { SYSTEM, base } = await import("../loop/kit.mjs");
const HERE = new URL("./", import.meta.url).pathname, R = JSON.parse(readFileSync(join(HERE, "result.json"), "utf8"));
const read = (f) => gunzipSync(readFileSync(join(HERE, "../train/runs-2", f))).toString().trim().split("\n").map((l) => JSON.parse(l)), V = { tock: base("g1b"), ts: base("ts") };
export function made() {
  const { train, held, rows } = split(read("tasks.jsonl.gz"), read("tries.jsonl.gz")), empty = new Set(R.left_out), programs = { tock: {}, ts: {} };
  for (const l of ["tock", "ts"]) for (const c of rows[l]) c.tasks.forEach((id, i) => (programs[l][id] ??= []).push(c.messages[2 + 2 * i].content));
  return { practice: train.filter((t) => !empty.has(t.id)), exam: held.filter((t) => !empty.has(t.id)), programs };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const out = process.argv[2], { practice, exam, programs } = made(); mkdirSync(out, { recursive: true });
  const save = (f, xs) => writeFileSync(join(out, f), xs.map((x) => JSON.stringify(x)).join("\n") + "\n");
  // Only the practice tasks' answers go to the training loop's grader. The exam is graded at home, after.
  save("tasks.jsonl", practice.map(({ id, name, cases }) => ({ id, name, cases })));
  for (const l of ["tock", "ts"]) {
    const row = (t) => ({ id: t.id, name: t.name, system: SYSTEM, text: learnPrompt(V[l], t) });
    save(`practice-${l}.jsonl`, practice.map((t) => ({ ...row(t), programs: programs[l][t.id] }))); save(`exam-${l}.jsonl`, exam.map(row));
  }
  console.log(JSON.stringify({ practice: practice.length, programs: Object.values(programs.tock).flat().length, exam: exam.length }));
}
