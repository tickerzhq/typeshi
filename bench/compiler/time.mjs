#!/usr/bin/env node
// How fast programs run in each language: programs gpt-oss-20b wrote at low effort for the 24 fresh tasks and got right, up to three for each language and task.
//   node bench/compiler/time.mjs <part> <parts>   writes times-<part>.json in this folder's runs. Run nothing else meanwhile.
//   node bench/compiler/time.mjs table            the table, from all parts
// Each program runs every hidden input 200 times a round, five rounds, taking turns with the others. Its best round counts.
// Not timed: building, starting, reading the inputs, and one pass over them before the clock starts.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { base } from "../loop/kit.mjs";
import { program, runAll } from "../loop/langs.mjs";
import { INTERPRETER, compile } from "./tock.mjs";
const HERE = new URL("./", import.meta.url).pathname, RUNS = join(HERE, "runs"), [a, b] = process.argv.slice(2), LS = ["tock", "rust", "go", "ts", "python", "ruby", "interpreted"];
const read = (f) => gunzipSync(readFileSync(join(HERE, "../loop/runs", f, "answers.jsonl.gz"))).toString().trim().split("\n").map((l) => JSON.parse(l));
const median = (xs) => { const x = [...xs].sort((p, q) => p - q), m = x.length >> 1; return x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2; };
/** The first eight learners' right programs. */
async function right() {
  const file = join(RUNS, "right.json"); if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const rows = [...read("langs").filter((x) => x.model === "gpt-oss-20b"), ...read("think").filter((x) => x.effort === "low" && x.arm !== "v0").map((x) => ({ ...x, lang: x.arm }))].filter((x) => x.learner <= 8).map((x) => ({ lang: x.lang, task: x.task, program: program(x) }));
  const g = await runAll(rows.map((x) => (x.lang === "g1b" ? { ...x, lang: "tock", source: base("g1b").source } : x))), n = {}, out = rows.filter((x, i) => g[i].solved && (n[x.lang + x.task] = (n[x.lang + x.task] ?? 0) + 1) <= 3);
  mkdirSync(RUNS, { recursive: true }); writeFileSync(file, JSON.stringify(out)); return out;
}
export function table() {
  const rows = readdirSync(RUNS).filter((f) => /^times-\d+\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(join(RUNS, f), "utf8"))), by = {};
  for (const r of rows) if (r.us) ((by[r.task] ??= {})[r.lang] ??= []).push(r.us);
  const tasks = Object.entries(by).filter(([, x]) => LS.every((l) => x[l])).map(([t, x]) => [t, Object.fromEntries(LS.map((l) => [l, median(x[l])]))]), geo = (f) => Math.exp(tasks.reduce((s, [, x]) => s + Math.log(f(x)), 0) / tasks.length);
  return { tasks, bad: rows.filter((r) => r.bad), rows: LS.map((l) => ({ language: l, median: +median(tasks.map(([, x]) => x[l])).toFixed(2), mean: +geo((x) => x[l]).toFixed(2), timesTock: +geo((x) => x[l] / x.tock).toFixed(2), fastestOn: tasks.filter(([, x]) => LS.every((m) => x[l] <= x[m])).length })), build: Object.fromEntries(["tock", "rust", "go"].map((l) => [l, median(rows.filter((r) => r.lang === l && r.build).map((r) => r.build))])) };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  if (a === "table") { const t = table(); console.table(t.rows); for (const [n, x] of t.tasks) console.log(n.padEnd(11), LS.map((l) => `${l} ${x[l].toFixed(2)}`).join("  ")); console.log(`${t.tasks.length} tasks, ${t.bad.length} programs left out, milliseconds to build: ${JSON.stringify(t.build)}`); } else {
    const all = await right(), mine = new Set([...new Set(all.map((x) => x.task))].filter((_, i) => i % +b === +a)), first = new Set(), jobs = all.filter((x) => mine.has(x.task)).flatMap((x) => (x.lang !== "g1b" ? [x] : [{ ...x, lang: "tock", program: compile(x.program) }, ...(first.has(x.task) ? [] : (first.add(x.task), [{ ...x, lang: "interpreted", source: INTERPRETER }]))]));
    const r = await runAll(jobs, 1, "compiler/time-worker.mjs", { rounds: 5, reps: 200 }); writeFileSync(join(RUNS, `times-${a}.json`), JSON.stringify(jobs.map((j, i) => ({ lang: j.lang, task: j.task, ...r[i] }))) + "\n"); console.log(`part ${a}: ${jobs.length} programs`);
  }
}
