// The thinking test and the loop (bench/loop): no model is asked here.
import test from "node:test";
import assert from "node:assert/strict";
import { prompt as first } from "../gpu/lib.mjs";
import { FRESH, SETS, base, examples, prompt } from "../loop/kit.mjs";
import { G, ask } from "../loop/langs.mjs";
import { edit } from "../loop/loop.mjs";

test("a learner gets the very prompt bench/gpu's learners got", () => { for (const arm of ["ts", "v0", "g1b"]) for (const id of ["podium", "tennis", "lots"]) assert.equal(prompt(base(arm), id), first(arm, id)); });
test("the 24 fresh tasks are new and their examples follow from their answers", () => {
  const old = Object.values(SETS).flat(); assert.equal(new Set(FRESH.map((t) => t.id)).size, 24);
  for (const t of FRESH) { assert.ok(!old.some((o) => o.id === t.id || o.text === t.text), t.id); for (const [i, o] of examples(t)) assert.deepEqual(t.solve(structuredClone(i)), o); }
});
test("an edit is applied once and exactly, or refused with the reason", () => {
  const v = { source: "a\n  b\nc\nb2", primer: "one\ntwo", lessons: { podium: "p", gate: "g", unpack: "u" } }, e = (w, a, b) => `NAME: x\n=== ${w}\n<<<<<<< SEARCH\n${a}=======\n${b}>>>>>>> REPLACE\n`;
  assert.equal(edit(v, e("interpreter", "a\n  b\n", "z $& \n")).source, "z $& \nc\nb2");
  assert.equal(edit(v, e("interpreter", "a\nb\n", "z\n")).source, "z\nc\nb2");
  assert.equal(edit(v, e("primer", "", "three\n")).primer, "one\ntwo\nthree");
  assert.equal(edit(v, "=== program gate\n```\nnew\n```\n").lessons.gate, "new");
  assert.throws(() => edit(v, e("interpreter", "b", "z\n").replace("b=", "b\n=")), /2 times/);
  assert.throws(() => edit(v, e("primer", "none\n", "z\n")), /not in the primer/);
  assert.throws(() => edit(v, "hello"), /no edit/);
});
test("the other languages get TypeScript's prompt with their own name, rules and lessons", () => {
  const tail = (p) => p.slice(p.indexOf("# Your task"));
  for (const l of G.languages) for (const t of FRESH) { const p = ask(l, t.id); assert.ok(!p.includes("TypeScript")); assert.equal(tail(p).replace(/in \w+, as described/, "in TypeScript, as described"), tail(prompt(base("ts"), t.id))); }
});
test("the numbers in the write-ups are the ones in the saved results", async () => {
  const { readFileSync } = await import("node:fs"), { table } = await import("../compiler/time.mjs"), read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const speed = read("../compiler/README.md"), t = table(); assert.equal(t.bad.length, 0);
  for (const r of t.rows) assert.ok(speed.includes(`| ${r.mean.toFixed(2)} | ${r.median.toFixed(2)} | ${r.timesTock.toFixed(2)} | ${r.fastestOn} |`), r.language);
  const loop = read("../loop/README.md"), think = JSON.parse(read("../loop/runs/think/results.json")).cells, langs = JSON.parse(read("../loop/runs/langs/results.json")).models["gpt-oss-20b"];
  for (const arm of ["ts", "v0", "g1b"]) for (const e of ["low", "medium"]) assert.ok(loop.includes(`${think[`${arm}/${e}`].solved} (`), `${arm}/${e}`);
  for (const [l, n] of [["python", "Python"], ["go", "Go"], ["rust", "Rust"], ["ruby", "Ruby"]]) assert.ok(loop.includes(`| ${n} | ${langs[l].solved} (`), n);
  const exam = JSON.parse(read("../loop/runs/loop/results.json")); assert.equal(exam.works, false);
  for (const m of Object.values(exam.models)) for (const [a, c] of Object.entries(m.cells)) assert.ok(loop.includes(`${c.solved} (${((100 * c.solved) / c.of).toFixed(1)}%)`), a);
});
test("the numbers in the training write-up are the ones in its saved results", async () => {
  const { readFileSync } = await import("node:fs"), read = (p) => readFileSync(new URL(p, import.meta.url), "utf8"), page = read("../train/README.md"), { sets } = JSON.parse(read("../train/runs/results.json"));
  for (const s of Object.values(sets)) for (const [n, c] of Object.entries(s.cells)) assert.ok(page.includes(`${c.solved} (${((100 * c.solved) / c.of).toFixed(1)}%)`), n);
  const main = sets.new.tests[0]; assert.ok(page.includes(`${(-main.points).toFixed(1)} points behind trained TypeScript, p = ${main.p}. TypeScript was ahead on ${main.tasksDown} tasks, tock on ${main.tasksUp}.`));
});
test("the numbers of the second training round are the ones in its saved results", async () => {
  const { readFileSync } = await import("node:fs"), read = (p) => readFileSync(new URL(p, import.meta.url), "utf8"), page = read("../train/README.md"), { sets } = JSON.parse(read("../train/runs-2/results.json"));
  for (const s of Object.values(sets)) for (const [n, c] of Object.entries(s.cells)) assert.ok(page.includes(`${c.solved} (${((100 * c.solved) / c.of).toFixed(1)}%)`), n);
  const main = sets.new.tests[0]; assert.ok(page.includes(`${(-main.points).toFixed(1)} points behind trained TypeScript, p = ${main.p}. TypeScript was ahead on ${main.tasksDown} tasks, tock on ${main.tasksUp}.`));
  for (const t of sets.old.tests.slice(1)) assert.ok(page.includes(`${t.points} points, p = ${t.p}`), t.what);
});
