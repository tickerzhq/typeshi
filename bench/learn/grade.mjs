#!/usr/bin/env node
// Grades the exam of the learning test and says who won.   node bench/learn/grade.mjs <folder with exam-*.jsonl[.gz]> [folder to write to]
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { SOLVE } from "../gpu/lib.mjs";
import { FRESH, base, signFlip } from "../loop/kit.mjs";
import { programOf } from "../train/data.mjs";
import { gradeAll } from "./step.mjs";
import { heldOut } from "../train/prep.mjs"; // after step.mjs, which picks the round
const HERE = new URL("./", import.meta.url).pathname, L = JSON.parse(readFileSync(join(HERE, "learn.json"), "utf8"));
export const ARMS = ["start", "try", "copy"];
/** The rule of learn.json: ahead of copying and ahead of the start, both below 0.05. */
export const wins = (tests) => ["try against copy", "try against start"].every((w) => { const t = tests.find((x) => x.what === w); return t.points > 0 && t.p < 0.05; });
/** Tests on right answers a task: { start, try, copy }, each a list in the same order of tasks. */
export function compare(per, learners) {
  const test = (a, b) => { const d = per[a].map((v, i) => v - per[b][i]); return { what: `${a} against ${b}`, points: +((100 * d.reduce((x, y) => x + y, 0)) / (d.length * learners)).toFixed(1), tasksUp: d.filter((v) => v > 0).length, tasksDown: d.filter((v) => v < 0).length, p: +signFlip(d).toFixed(4) }; };
  return [test("try", "copy"), test("try", "start"), test("copy", "start")];
}
async function main(dir, to = dir) {
  const { hidden } = await import(join(SOLVE, "lib.mjs")), lines = (f) => { const p = join(dir, f), s = existsSync(p) ? readFileSync(p, "utf8") : gunzipSync(readFileSync(`${p}.gz`)).toString(); return s.trim().split("\n").map((l) => JSON.parse(l)); };
  const made = gunzipSync(readFileSync(join(HERE, "../train/runs-2/tasks.jsonl.gz"))).toString().trim().split("\n").map((l) => JSON.parse(l)).filter((t) => heldOut(t.id)), sets = { heldOut: made, fresh: FRESH.map((t) => ({ id: t.id, name: t.id, cases: hidden(t) })) }, source = base("g1b").source, out = { protocol: L.protocol, sets: {} }, per = { heldOut: {}, fresh: {} };
  for (const arm of ARMS) {
    const rows = lines(`exam-${arm}.jsonl`), want = (made.length + FRESH.length) * L.learners; if (rows.length !== want) throw new Error(`${arm} has ${rows.length} answers, not ${want}`);
    const at = Object.fromEntries(Object.values(sets).flat().map((t) => [t.id, t])), got = await gradeAll(rows.map((r) => ({ source, program: programOf(at[r.task].name, r) ?? "", cases: at[r.task].cases })));
    for (const [s, ts] of Object.entries(sets)) {
      const n = Object.fromEntries(ts.map((t) => [t.id, 0])), seen = { ...n }, why = {}; rows.forEach((r, i) => { if (!(r.task in n)) return; seen[r.task]++; if (got[i].solved) n[r.task]++; else { const w = r.finish === "length" ? "cut off" : got[i].why.split(":")[0]; why[w] = (why[w] ?? 0) + 1; } });
      if (Object.values(seen).some((v) => v !== L.learners)) throw new Error(`${arm}: a task without ${L.learners} answers`);
      per[s][arm] = ts.map((t) => n[t.id]); ((out.sets[s] ??= { tasks: ts.length, arms: {} }).arms)[arm] = { solved: per[s][arm].reduce((a, b) => a + b, 0), of: ts.length * L.learners, why, perTask: n };
    }
  }
  for (const s of Object.keys(sets)) out.sets[s].tests = compare(per[s], L.learners);
  out.tryingWins = wins(out.sets.heldOut.tests); writeFileSync(join(to, "results.json"), JSON.stringify(out, null, 1) + "\n");
  for (const [s, o] of Object.entries(out.sets)) { for (const a of ARMS) console.log(s, a, `${o.arms[a].solved}/${o.arms[a].of}`, `${((100 * o.arms[a].solved) / o.arms[a].of).toFixed(1)}%`, JSON.stringify(o.arms[a].why)); for (const t of o.tests) console.log(s, JSON.stringify(t)); } console.log("trying wins:", out.tryingWins);
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(new URL(import.meta.url).pathname)) await main(...process.argv.slice(2));
