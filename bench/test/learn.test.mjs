// The learning test (bench/learn), without a model: who gets which task, equal amounts, no exam task in practice, and the rule that names a winner.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import "../learn/round.mjs";
import { chats, even, parts, pick } from "../learn/step.mjs";
import { compare, wins } from "../learn/grade.mjs";
import { heldOut } from "../train/prep.mjs";
const at = (p) => new URL(p, import.meta.url).pathname, L = JSON.parse(readFileSync(at("../learn/learn.json"), "utf8"));

test("the parts never share a task, and the order comes from the ids alone", () => {
  const ids = Array.from({ length: 50 }, (_, i) => `t${i}`), s = { start_tasks: 10, rounds: 2, round_tasks: 15 }, p = parts(ids, s), all = [p.start, ...p.rounds].flat();
  assert.equal(new Set(all).size, 40); assert.deepEqual(parts([...ids].reverse(), s), p); assert.throws(() => parts(ids, { ...s, rounds: 3 }), /needed/);
});
test("both arms learn the same number of different programs, first ones first", () => {
  const a = pick(["a", "b", "c"], { a: ["1", " 1", "2", "3"], b: ["4"] }, 2), b = pick(["a", "b", "c"], { c: ["9"] }, 2);
  assert.deepEqual(a.map((p) => p.program).sort(), ["1", "2", "4"]); assert.deepEqual(a.map((p) => p.k), [0, 0, 1]);
  const [x, y] = even(a, b); assert.equal(x.length, 1); assert.equal(y.length, 1); assert.equal(x[0].k, 0);
});
test("a chat never holds a task twice", () => {
  const t = (id) => [id, { name: `n-${id}`, text: "Return the input.", cases: Array.from({ length: 64 }, (_, i) => [i, i]) }], cs = chats([{ id: "a", program: "p" }, { id: "b", program: "q" }, { id: "a", program: "r" }], Object.fromEntries([t("a"), t("b")]), 8);
  assert.deepEqual(cs.map((c) => c.tasks), [["a", "b"], ["a"]]); assert.ok(cs[0].messages[1].content.length > cs[0].messages[3].content.length); assert.match(cs[0].messages[4].content, /### n-b\n```\nq\n```/);
});
test("trying wins only when it beats copying and the start", () => {
  const n = 40, flat = Array(n).fill(3), up = Array(n).fill(5); assert.ok(wins(compare({ start: flat, copy: flat, try: up }, 8)));
  for (const per of [{ start: flat, copy: flat, try: flat }, { start: flat, copy: up, try: up }, { start: up, copy: flat, try: up }, { start: up, copy: up, try: flat }]) assert.ok(!wins(compare(per, 8)));
  assert.equal(compare({ start: flat, copy: flat, try: up }, 8)[0].points, 25);
});
test("the prepared job holds no exam task in practice, and its exam is the whole held-out set", () => {
  const dir = mkdtempSync(join(tmpdir(), "learn-")); try {
    const r = spawnSync(process.execPath, ["--no-warnings", at("../learn/step.mjs"), "prep", dir], { encoding: "utf8", maxBuffer: 1 << 28 }); assert.equal(r.status, 0, r.stderr);
    const rows = (f) => readFileSync(join(dir, f), "utf8").trim().split("\n").map((l) => JSON.parse(l)), exam = rows("exam.jsonl"), start = rows("learn-start.jsonl").flatMap((c) => c.tasks), rounds = Array.from({ length: L.rounds }, (_, i) => rows(`ask-${i + 1}.jsonl`).map((t) => t.task));
    assert.equal(start.length, L.start_tasks); for (const x of rounds) assert.equal(x.length, L.round_tasks);
    const practice = [start, ...rounds].flat(); assert.equal(new Set(practice).size, practice.length); assert.ok(!practice.some(heldOut));
    assert.equal(exam.filter((t) => t.set !== "fresh").length, 407); assert.ok(exam.filter((t) => t.set !== "fresh").every((t) => heldOut(t.task))); assert.equal(exam.filter((t) => t.set === "fresh").length, 24);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("a machine without a box stops the grading, and never counts the answers as wrong", () => {
  // No bubblewrap on the PATH, and a Node told not to stand in for it.
  const r = spawnSync(process.execPath, ["--no-warnings", "--input-type=module", "-e", `Object.defineProperty(process, "allowedNodeEnvironmentFlags", { value: new Set() }); const { gradeAll } = await import(${JSON.stringify(at("../learn/step.mjs"))}); console.log(JSON.stringify(await gradeAll([{ source: "", program: "x", cases: [[1, 1]] }])));`], { encoding: "utf8", env: { PATH: "/nowhere" } });
  assert.notEqual(r.status, 0); assert.match(r.stderr, /no box for a model's code/); assert.equal(r.stdout, "");
});
