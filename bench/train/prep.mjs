#!/usr/bin/env node
// Turns the tasks of data.mjs into what the GPU job needs.   [ROUND=2] node bench/train/prep.mjs <data folder> <job folder>
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { FRESH, SYSTEM, base, prompt, sha } from "../loop/kit.mjs";
import { learnPrompt } from "./data.mjs";
const HERE = new URL("./", import.meta.url).pathname, ROUND = process.env.ROUND === "2" ? "-2" : "", T = JSON.parse(readFileSync(join(HERE, `train${ROUND}.json`), "utf8"));
const V = { tock: base("g1b"), ts: base("ts") }, read = (f) => gunzipSync(readFileSync(f)).toString().trim().split("\n").map((l) => JSON.parse(l));
/** One task in six is held out, by its id alone, so nothing about its difficulty decides. */
export const heldOut = (id) => parseInt(sha(`held out ${id}`).slice(0, 8), 16) % T.held_out_one_in === 0;
/** What a held-out task is for. A later round has its own exam, and sits the last one's again as "old". None of them is ever trained on. */
export const setOf = (id) => (!heldOut(id) ? null : Number(id.slice(1)) >= (T.exam_from ?? 0) ? "new" : "old");
const words = (s, n = 5) => { const w = s.toLowerCase().match(/[a-z0-9]+/g) ?? []; return new Set(w.slice(0, 1 - n).map((_, i) => w.slice(i, i + n).join(" "))); };
/** Tasks to leave out of practice because an exam task shares more than `most` of the shorter one's runs of five words. */
export function tooNear(tasks, exam, most) {
  const at = new Map(), size = exam.map((t, i) => { const g = words(t.text); for (const x of g) at.set(x, [...(at.get(x) ?? []), i]); return g.size; });
  return new Set(tasks.filter((t) => { const g = words(t.text), n = new Map(); for (const x of g) for (const i of at.get(x) ?? []) n.set(i, (n.get(i) ?? 0) + 1); return [...n].some(([i, k]) => k / Math.max(1, Math.min(g.size, size[i])) > most); }).map((t) => t.id));
}
export function split(tasks, tries) {
  const right = {}; for (const r of tries) if (r.solved) ((right[r.task] ??= { ts: [], tock: [] })[r.lang]).push(r.program.trim());
  const both = tasks.filter((t) => right[t.id]?.ts.length && right[t.id]?.tock.length), held = tasks.filter((t) => heldOut(t.id)), near = T.near === undefined ? new Set() : tooNear(both, held, T.near), train = both.filter((t) => !heldOut(t.id) && !near.has(t.id)), picks = [];
  for (const t of train) { const xs = Object.fromEntries(["tock", "ts"].map((l) => [l, [...new Set(right[t.id][l])]])), n = Math.min(T.programs_a_task, xs.tock.length, xs.ts.length); for (let k = 0; k < n; k++) picks.push({ t, k, tock: xs.tock[k], ts: xs.ts[k], at: sha(`order ${t.id} ${k}`) }); }
  // Eight tasks to a chat, never the same task twice in one: an earlier answer to it would be there to copy.
  picks.sort((a, b) => a.k - b.k || (a.at < b.at ? -1 : 1)); const chats = [];
  for (const p of picks) { const c = chats.find((c) => c.length < T.programs_a_chat && !c.some((q) => q.t.id === p.t.id)); if (c) c.push(p); else chats.push([p]); }
  const rows = Object.fromEntries(["tock", "ts"].map((l) => [l, chats.map((c) => ({ tasks: c.map((p) => p.t.id), messages: [{ role: "system", content: SYSTEM }, ...c.flatMap((p, i) => { const q = learnPrompt(V[l], p.t); return [{ role: "user", content: i ? q.slice(q.lastIndexOf(`\n## ${p.t.name}\n`) + 1) : q }, { role: "assistant", content: `### ${p.t.name}\n\`\`\`\n${p[l]}\n\`\`\`` }]; })] }))]));
  // A held-out task needs no more than any kept task: one right program from another writer, in TypeScript in round one, in either language since.
  return { train, programs: picks.length, held, near: both.filter((t) => !heldOut(t.id)).length - train.length, rows };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [data, out] = process.argv.slice(2), { train, programs, held, near, rows } = split(read(join(data, "tasks.jsonl.gz")), read(join(data, "tries.jsonl.gz"))); mkdirSync(out, { recursive: true });
  const lines = (f, xs) => writeFileSync(join(out, f), xs.map((x) => JSON.stringify(x)).join("\n") + "\n");
  for (const l of ["tock", "ts"]) { lines(`train-${l}.jsonl`, rows[l]); lines(`exam-${l}.jsonl`, [...held.map((t) => ({ set: setOf(t.id), task: t.id, name: t.name, system: SYSTEM, text: learnPrompt(V[l], t) })), ...FRESH.map((t) => ({ set: "fresh", task: t.id, name: t.id, system: SYSTEM, text: prompt(V[l], t.id) }))]); }
  for (const f of ["aws_job.py", "train.py", "ask.py"]) copyFileSync(join(HERE, f), join(out, f));
  writeFileSync(join(out, "train.json"), JSON.stringify(T, null, 2) + "\n");
  console.log(JSON.stringify({ tasksTrained: train.length, programsEach: programs, chatsEach: rows.tock.length, heldOut: held.filter((t) => setOf(t.id) === "new").length, old: held.filter((t) => setOf(t.id) === "old").length, tooNear: near, fresh: FRESH.length }));
}
