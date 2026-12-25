#!/usr/bin/env node
// Grades the answers of the GPU job in the box.   node bench/train/grade.mjs <data folder> <answers folder>
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { SOLVE } from "../gpu/lib.mjs";
import { FRESH, base, signFlip } from "../loop/kit.mjs";
import { boxed, programOf } from "./data.mjs";
import { heldOut } from "./prep.mjs";
const HERE = new URL("./", import.meta.url).pathname, T = JSON.parse(readFileSync(join(HERE, "train.json"), "utf8")), { hidden } = await import(join(SOLVE, "lib.mjs")), [data, dir] = process.argv.slice(2);
const V = { tock: base("g1b").source, ts: null }, made = gunzipSync(readFileSync(join(data, "tasks.jsonl.gz"))).toString().trim().split("\n").map((l) => JSON.parse(l)).filter((t) => heldOut(t.id));
const sets = { new: made, fresh: FRESH.map((t) => ({ id: t.id, name: t.id, cases: hidden(t) })) }, out = { protocol: T.protocol, sets: {} }, solved = {};
for (const [who, lang] of T.cells) {
  const cell = `${who}-${lang}`, rows = readFileSync(join(dir, `${cell}.jsonl`), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const task = Object.fromEntries(Object.entries(sets).flatMap(([s, ts]) => ts.map((t) => [`${s}/${t.id}`, t]))), jobs = rows.map((r) => { const t = task[`${r.set}/${r.task}`]; return { source: V[lang], program: programOf(t.name, r) ?? "", cases: t.cases }; }), parts = [];
  for (let i = 0; i < jobs.length; i += 24) parts.push(jobs.slice(i, i + 24));
  const one = (j) => boxed([j]).then((r) => r[0], () => ({ solved: false, why: "stopped the grader" })), got = (await Promise.all(parts.map((p) => boxed(p).catch(() => Promise.all(p.map(one)))))).flat();
  for (const [s, ts] of Object.entries(sets)) {
    const at = rows.flatMap((r, i) => (r.set === s ? [i] : [])), per = ts.map((t) => at.filter((i) => rows[i].task === t.id && got[i].solved).length), why = {}; solved[`${s}/${cell}`] = per;
    for (const i of at) if (!got[i].solved) { const w = rows[i].finish === "length" ? "cut off" : got[i].why.split(":")[0]; why[w] = (why[w] ?? 0) + 1; }
    if (at.length !== ts.length * T.learners) throw new Error(`${s}/${cell} has ${at.length} answers, not ${ts.length * T.learners}`);
    ((out.sets[s] ??= { tasks: ts.length, cells: {}, tests: [] }).cells)[cell] = { solved: per.reduce((a, b) => a + b, 0), of: at.length, why, perTask: Object.fromEntries(ts.map((t, i) => [t.id, per[i]])) };
    console.log(s.padEnd(6), cell.padEnd(10), `${out.sets[s].cells[cell].solved}/${at.length}`, `${((100 * out.sets[s].cells[cell].solved) / at.length).toFixed(1)}%`, JSON.stringify(why));
  }
}
for (const [s, o] of Object.entries(out.sets)) {
  const p = (c) => solved[`${s}/${c}`], minus = (a, b) => a.map((v, i) => v - b[i]), test = (what, d) => { const r = { what, points: +((100 * d.reduce((a, b) => a + b, 0)) / (d.length * T.learners)).toFixed(1), tasksUp: d.filter((v) => v > 0).length, tasksDown: d.filter((v) => v < 0).length, p: +signFlip(d).toFixed(4) }; o.tests.push(r); console.log(`${s}: ${what}: ${r.points} points, ${r.tasksUp} up, ${r.tasksDown} down, p = ${r.p}`); };
  test("trained tock against trained TypeScript", minus(p("tock-tock"), p("ts-ts"))); test("tock, trained against not", minus(p("tock-tock"), p("base-tock"))); test("TypeScript, trained against not", minus(p("ts-ts"), p("base-ts")));
  test("gain of tock against gain of TypeScript", minus(minus(p("tock-tock"), p("base-tock")), minus(p("ts-ts"), p("base-ts"))));
}
writeFileSync(join(dir, "results.json"), JSON.stringify(out, null, 1) + "\n");
