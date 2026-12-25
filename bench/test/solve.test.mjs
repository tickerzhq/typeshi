import assert from "node:assert/strict";
import { test } from "node:test";
import { SETS, hidden, examples, blocks, grade, same, jailed, read } from "../solve/lib.mjs";
import { gate, versionOf, scramble, drifted } from "../solve/run.mjs";
import { signFlip } from "../solve/stats.mjs";

const core = versionOf("v0").source, one = (id, input, answer) => ({ id, gen: () => input, edge: [], solve: () => answer });
const runs = (program, input, answer) => grade([one("t", input, answer)], { t: program }, core).t;

test("the frozen files are the frozen files", () => assert.deepEqual(drifted(), []));
test("no task is in two sets, and every task has hidden inputs with more than one answer", () => {
  const { hard, ...sets } = SETS, ids = Object.values(sets).flat().map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of Object.values(SETS).flat()) assert.ok(new Set(hidden(t).map((x) => JSON.stringify(x[1]))).size > 15, t.id);
});
test("the two examples of a task do not show a hidden edge case's answer as something else", () => {
  for (const t of Object.values(SETS).flat()) for (const [i, o] of examples(t)) assert.ok(same(t.solve(structuredClone(i)), o));
});
test("the starting core and TypeScript run their three lessons right", () => {
  for (const v of ["v0", "notes"]) assert.deepEqual(gate(versionOf(v)), []);
  for (const r of Object.values(grade(SETS.lessons, versionOf("ts").lessons, null))) assert.ok(r.solved);
});
test("the core: state, floor division, records, early return and errors", () => {
  assert.ok(runs("fn main(n) { let s = 0; for i in n { if i % 2 == 1 { continue; } s = s + i; } return s; }", 7, 12).solved);
  assert.ok(runs("fn main(n) { return [-7 / 2, -7 % 3, !(1 == 2)]; }", 0, [-4, 2, true]).solved);
  assert.ok(runs('fn main(m) { m["b"] = f(m["a"]); return m; } fn f(x) { while true { x = x + 1; if x > 5 { return x; } } }', { a: 1 }, { b: 6, a: 1 }).solved);
  for (const bad of ["fn main(x) { return y; }", "fn main(x) { return [1][1]; }", "fn main(x) { return 1 / 0; }", 'fn main(x) { return 1 + "a"; }', "fn main(x) { while true { } }", "fn main(x) { return 1 }"]) assert.match(runs(bad, 0, 0).why, /stopped/, bad);
});
test("one wrong hidden input fails a program", () => {
  const t = SETS.lessons[2], lessons = versionOf("v0").lessons;
  assert.ok(grade([t], lessons, core).unpack.solved);
  assert.ok(!grade([t], { unpack: lessons.unpack.replace('if digits != "" { return null; }', "") }, core).unpack.solved);
});
test("answers are compared as JSON values", () => {
  assert.ok(same({ a: 1, b: [2] }, { b: [2], a: 1 }));
  for (const [a, b] of [[[], {}], [null, 0], ["1", 1], [[1], [1, 2]], [{ a: null }, {}]]) assert.ok(!same(a, b));
});
test("a program is read from its block, and a missing one is not solved", () => {
  assert.deepEqual(blocks("### a\n```\nx\n```\n\n### `b`\n```ts\ny\nz\n```"), { a: "x", b: "y\nz" });
  // The first parser took the last line of c for a heading and lost d.
  assert.deepEqual(blocks("```\n# lost\n```\n\n### c\n```\nx\n# check: right\n```\n### d\n```\ny\n```"), { c: "x\n# check: right", d: "y" });
  assert.equal(grade([one("t", 0, 0)], {}, core).t.why, "no answer");
});
test("scrambling keeps the prose and the words, and moves the code", () => {
  const s = "Use `len(x)` here.\n```\nfn main(a) {\n  return a;\n}\n```\nThen `push(xs, 1)`.", t = scramble(s), words = (x) => x.match(/\w+|[^\w\s]/g).sort().join(" ");
  assert.notEqual(t, s); assert.equal(words(t), words(s)); assert.equal(t, scramble(s)); assert.match(t, /^Use `.*` here\.$/m);
  const L = read("lessons.core.md"), bad = blocks(scramble(L));
  for (const r of Object.values(grade(SETS.lessons, bad, core))) assert.ok(!r.solved);
});
test("the evolved language runs the attempt its examples support, and scrambled lessons teach nothing that runs", () => {
  const { source } = versionOf("g1b"), t = one("t", 5, 6);
  const p = "example 1 -> 2\nexample 3 -> 4\nfn main(input) {\n  return input + 1\n}\nfn main(input) {\n  return input * 2\n}";
  assert.ok(grade([t], { t: p }, source).t.solved);
  assert.ok(!grade([t], { t: p.replace(/^example .*\n/gm, "") }, source).t.solved);
  const o = JSON.parse(read("results.json")); assert.equal(o.arms.scrambled.solved, 0);
});
test("the sign-flip test is exact", () => {
  assert.equal(signFlip([1, 1, 1, 1]), 0.125); assert.equal(signFlip([1, -1]), 1); assert.equal(signFlip([0, 0]), 1); assert.equal(signFlip([3, 1]), 0.5);
});
test("a model's code gets no files, no network and no process", () => {
  assert.throws(() => jailed('require("fs").readFileSync("/etc/hostname")', ""));
  const r = grade([one("t", 0, "undefined")], { t: 'function solve() { let C; try { C = this.constructor.constructor("return typeof process")(); } catch { C = "undefined"; } return C; }' }, null).t;
  assert.ok(r.solved, r.why);
});
