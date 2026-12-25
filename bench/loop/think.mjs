#!/usr/bin/env node
// The thinking test (think.json): one model, three amounts of thinking, three languages, 24 fresh tasks.
//   node bench/loop/think.mjs run <folder>     ask every learner, save the raw answers
//   node bench/loop/think.mjs grade <folder>   grade saved answers in the box, write results.json beside them
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { join } from "node:path";
import { FRESH, HERE, SYSTEM, asker, base, grade, prompt, sha, signFlip } from "./kit.mjs";

export const T = JSON.parse(readFileSync(join(HERE, "think.json"), "utf8"));
const versions = Object.fromEntries(T.arms.map((a) => [a, base(a)])), ids = FRESH.map((t) => t.id);
const key = (r) => `${r.effort}/${r.arm}/${r.task}/${r.learner}`;
/** What the score depends on. It is saved with the answers, and answers to anything else are refused. */
export const rules = () => sha(JSON.stringify([T, SYSTEM, T.arms.map((a) => ids.map((id) => prompt(versions[a], id))), readFileSync(join(HERE, "tasks.mjs"), "utf8")]));

async function ask(dir) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "answers.jsonl"), q = asker(T.cap_usd); writeFileSync(join(dir, "head.json"), JSON.stringify({ rules: rules(), started: new Date().toISOString() }) + "\n");
  // Learner 1 of every cell, then learner 2, and the cells take turns, so no cell runs at its own time of day.
  const cells = Array.from({ length: T.learners }, (_, i) => i + 1).flatMap((learner) => ids.flatMap((task) => T.efforts.flatMap((effort) => T.arms.map((arm) => ({ effort, arm, task, learner })))));
  let done = 0, lost = 0;
  await Promise.all(cells.map(async (c) => {
    try {
      const r = await q({ ...T.model, extra: { reasoning_effort: c.effort } }, SYSTEM, prompt(versions[c.arm], c.task), T.sampling);
      appendFileSync(file, JSON.stringify({ ...c, finish: r.finish, tokens_in: r.tokens_in, tokens_out: r.tokens_out, thought: r.thought, text: r.text }) + "\n");
    } catch (e) { if (!lost++) console.log(`lost: ${e.message}`); }
    if (++done % 200 === 0) console.log(`${done} of ${cells.length}, ${q.spent().toFixed(3)} USD`);
  }));
  q.end();
  writeFileSync(join(dir, "answers.jsonl.gz"), gzipSync(readFileSync(file)));
  console.log(`${cells.length - lost} answers, ${lost} lost, ${q.spent().toFixed(4)} USD`);
}
async function score(dir) {
  const head = JSON.parse(readFileSync(join(dir, "head.json"), "utf8")); if (head.rules !== rules()) throw new Error("these answers are to other rules");
  const rows = gunzipSync(readFileSync(join(dir, "answers.jsonl.gz"))).toString().trim().split("\n").map((l) => JSON.parse(l)), have = new Map(rows.map((r) => [key(r), r]));
  const learners = Array.from({ length: T.learners }, (_, i) => i + 1).filter((learner) => T.efforts.every((effort) => T.arms.every((arm) => ids.every((task) => have.has(key({ effort, arm, task, learner }))))));
  const cells = {}, per = {};
  for (const arm of T.arms) for (const effort of T.efforts) {
    const xs = learners.flatMap((learner) => ids.map((task) => have.get(key({ effort, arm, task, learner })))), g = await grade(versions[arm], xs), name = `${arm}/${effort}`;
    per[name] = ids.map((id) => g.filter((r, i) => xs[i].task === id && r.solved).length);
    cells[name] = { solved: g.filter((r) => r.solved).length, of: g.length, cutOff: g.filter((r) => r.why === "cut off").length, noAnswer: g.filter((r) => r.why === "no answer").length, tokensOut: Math.round(xs.reduce((n, r) => n + r.tokens_out, 0) / xs.length), perTask: Object.fromEntries(ids.map((id, i) => [id, per[name][i]])) };
    console.log(name.padEnd(12), `${cells[name].solved}/${g.length}`, `${((100 * cells[name].solved) / g.length).toFixed(1)}%`, `cut off ${cells[name].cutOff}`, `${cells[name].tokensOut} tokens`);
  }
  const n = learners.length * ids.length, minus = (a, b) => per[a].map((v, i) => v - per[b][i]);
  const test = (what, d) => ({ what, points: +((100 * d.reduce((x, y) => x + y, 0)) / n).toFixed(1), tasksUp: d.filter((v) => v > 0).length, tasksDown: d.filter((v) => v < 0).length, p: +signFlip(d).toFixed(4) });
  const grow = (a, b) => { const hi = minus(`${a}/high`, `${b}/high`), lo = minus(`${a}/low`, `${b}/low`); return hi.map((v, i) => v - lo[i]); };
  const tests = [{ primary: true, ...test("gain of g1b over v0, high minus low", grow("g1b", "v0")) }, test("gain of g1b over ts, high minus low", grow("g1b", "ts")),
    ...T.efforts.flatMap((e) => ["v0", "ts"].map((b) => test(`g1b against ${b} at ${e}`, minus(`g1b/${e}`, `${b}/${e}`)))), ...T.arms.map((a) => test(`${a}, high against low`, minus(`${a}/high`, `${a}/low`)))];
  for (const t of tests) console.log(`${t.what}: ${t.points} points, ${t.tasksUp} tasks up, ${t.tasksDown} down, p = ${t.p}`);
  writeFileSync(join(dir, "results.json"), JSON.stringify({ protocol: T.protocol, rules: head.rules, learners: learners.length, of: T.learners, answers: rows.length, cells, tests }, null, 1) + "\n");
}
if (process.argv[1] === new URL(import.meta.url).pathname) { const [cmd, dir] = process.argv.slice(2); await (cmd === "run" ? ask(dir) : score(dir)); }
