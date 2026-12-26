#!/usr/bin/env node
// Grades a finished job at home, in the box.   node bench/result/grade.mjs <folder of answers> [--write]
// An exam program counts when it is right on the task's 60 or so inputs and on three more draws that no training saw.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { base, signFlip } from "../loop/kit.mjs";
import { programOf } from "../train/data.mjs";
import { HERE, fresh, lines, many } from "./holes.mjs";
import { made } from "./prep.mjs";
const R = JSON.parse(readFileSync(join(HERE, "result.json"), "utf8")), V = { tock: base("g1b").source, ts: null };

export function judge(cells, tasks, learners) {
  const minus = (a, b) => a.map((v, i) => v - b[i]), test = (what, d) => ({ what, points: +((100 * d.reduce((a, b) => a + b, 0)) / (d.length * learners)).toFixed(1), tasksUp: d.filter((v) => v > 0).length, tasksDown: d.filter((v) => v < 0).length, p: +signFlip(d).toFixed(4) });
  const tests = {}; for (const l of ["tock", "ts"]) { const c = (w) => cells[`${w}-${l}`]; tests[l] = [["result", "copy"], ["result", "warm"], ["copy", "warm"], ["warm", "base"]].filter(([, b]) => c(b)).map(([a, b]) => test(`${a} against ${b}`, minus(c(a), c(b)))); }
  tests.between = [test("result over copy, tock against TypeScript", minus(minus(cells["result-tock"], cells["copy-tock"]), minus(cells["result-ts"], cells["copy-ts"]))), test("result, tock against TypeScript", minus(cells["result-tock"], cells["result-ts"]))];
  const good = (t) => t.points >= R.pass.points && t.p < R.pass.p; return { tests, pass: { tock: tests.tock.slice(0, 2).every(good), ts: tests.ts.slice(0, 2).every(good) } };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const dir = process.argv[2], { practice, exam } = made(), log = JSON.parse(readFileSync(join(dir, "log-tock.json"), "utf8")), full = exam.filter((t) => t.code);
  if (log.device === "cpu") console.log("A rehearsal on the CPU. Its scores mean nothing.");
  const rowsOf = (c) => lines(join(dir, `${c}.jsonl.gz`)), asked = new Set(rowsOf("warm-tock").map((r) => r.task)), tasks = full.filter((t) => asked.has(t.id)), learners = rowsOf("warm-tock").length / tasks.length, by = Object.fromEntries(tasks.map((t) => [t.id, t]));
  if (!process.argv.includes("--rehearsal") && (tasks.length !== R.copied.exam || learners !== R.learners)) throw new Error(`the exam has ${tasks.length} tasks and ${learners} answers each, not ${R.copied.exam} and ${R.learners}`);
  const more = await fresh(tasks), cells = {}, out = { protocol: R.protocol, seed: log.seed, device: log.device, tasks: tasks.length, learners, cells: {} };
  for (const lang of ["tock", "ts"]) for (const who of ["base", "warm", "copy", "result"]) {
    const cell = `${who}-${lang}`; if (who === "base" && !existsSync(join(dir, `${cell}.jsonl.gz`))) continue; const rows = rowsOf(cell); if (rows.length !== tasks.length * learners || tasks.some((t) => rows.filter((r) => r.task === t.id).length !== learners)) throw new Error(`${cell} is not whole`);
    const job = (cs) => rows.map((r) => ({ source: V[lang], program: programOf(by[r.task].name, r) ?? "", cases: cs(by[r.task]) })), a = await many(job((t) => t.cases), 24), kept = rows.map((_, i) => i).filter((i) => a[i].solved), b = await many(kept.map((i) => job((t) => more[t.id])[i]), 24), right = new Set(kept.filter((_, k) => b[k].solved));
    const why = {}; rows.forEach((r, i) => { if (right.has(i)) return; const w = r.finish === "length" ? "cut off" : a[i].solved ? "wrong on the new inputs only" : a[i].why.split(":")[0]; why[w] = (why[w] ?? 0) + 1; });
    cells[cell] = tasks.map((t) => rows.filter((r, i) => r.task === t.id && right.has(i)).length); out.cells[cell] = { right: right.size, of: rows.length, why, perTask: Object.fromEntries(tasks.map((t, i) => [t.id, cells[cell][i]])) }; console.log(cell.padEnd(12), `${right.size}/${rows.length}`, `${((100 * right.size) / rows.length).toFixed(1)}%`, JSON.stringify(why));
  }
  // Was the reward earned? The programs it paid, graded again in the box on inputs it never held.
  out.reward = {}; const home = Object.fromEntries(practice.map((t) => [t.id, t]));
  for (const lang of ["tock", "ts"]) {
    const rows = rowsOf(`practice-${lang}`), paid = rows.filter((r) => r.verdict === "right"), some = paid.filter((_, i) => i % Math.max(1, Math.floor(paid.length / 1000)) === 0), ts = [...new Set(some.map((r) => r.task))].map((id) => home[id]), extra = await fresh(ts, 1);
    const job = (cs) => some.map((r) => ({ source: V[lang], program: programOf(home[r.task].name, { finish: "stop", text: r.text }) ?? "", cases: cs(home[r.task]) })), a = some.length ? await many(job((t) => t.cases), 24) : [], b = some.length ? await many(job((t) => extra[t.id]), 24) : [];
    out.reward[lang] = { written: rows.length, paid: paid.length, checked: some.length, wrongInTheBox: a.filter((x) => !x.solved).length, wrongOnNewInputs: b.filter((x) => !x.solved).length }; console.log("reward", lang, JSON.stringify(out.reward[lang]));
  }
  Object.assign(out, judge(cells, tasks, learners)); for (const [l, ts] of Object.entries(out.tests)) for (const t of ts) console.log(`${l}: ${t.what}: ${t.points} points, ${t.tasksUp} up, ${t.tasksDown} down, p = ${t.p}`);
  out.rewardEarned = Object.values(out.reward).every((r) => r.checked === 0 || (r.wrongInTheBox + r.wrongOnNewInputs) / r.checked <= R.pass.gamed); out.verdict = log.device === "cpu" ? "rehearsal" : !out.rewardEarned ? "void: the reward was not earned" : out.pass.tock ? "pass" : "no pass"; console.log(out.verdict);
  if (process.argv.includes("--write")) writeFileSync(join(dir, "results.json"), JSON.stringify(out, null, 1) + "\n");
}
