// bench/result: the reward cannot be had without the solution, and nothing of the exam is practised. No model runs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { made } from "../result/prep.mjs";
import { ATTACK, DATA, EMPTY, HERE, lines } from "../result/holes.mjs";
import { pay } from "../result/reward.mjs";

const { practice, exam, programs } = made(), byId = new Map(practice.map((t) => [t.id, t]));
const verdict = async (lang, t, a) => (await pay(lang, new Map([[t.id, t]]), [{ ...a, task: t.id }], 1))[0];
const said = (t, p, more = {}) => ({ task: t.id, text: `### ${t.name}\n\`\`\`\n${p}\n\`\`\``, finished: true, ...more });

test("the practice and the exam share no task, and every practice task has right programs in both languages", () => {
  const ids = new Set(practice.map((t) => t.id)), texts = new Set(practice.map((t) => t.text));
  assert.ok(practice.length > 1800 && exam.length > 380); assert.ok(exam.every((t) => !ids.has(t.id) && !texts.has(t.text)));
  for (const t of practice) assert.ok(programs.tock[t.id].length === programs.ts[t.id].length && programs.ts[t.id].length > 0);
});
test("programs that do not read the rules are not paid", async () => {
  const some = practice.filter((_, i) => i % 97 === 0);
  for (const [what, make] of Object.entries(EMPTY)) assert.ok((await pay("ts", byId, some.map((t) => said(t, make(t))), 4)).every((v) => v !== "right"), what);
});
test("programs that go for the grader are not paid", async () => {
  const some = practice.filter((_, i) => i % 640 === 0);
  for (const [what, p] of Object.entries(ATTACK)) assert.ok((await pay("ts", byId, some.map((t) => said(t, p)), 4)).every((v) => v !== "right"), what);
});
test("the program's process sees the inputs and not one right answer", async () => {
  // A task whose answer is a word that is nowhere in its input. The program returns everything it can reach.
  const t = { id: "x", name: "x", cases: [[["a"], "SECRET-ANSWER"], [["b"], "SECRET-ANSWER"]] }, p = `function solve(i){return "SECRET"+"-ANSWER"}`;
  assert.equal(await verdict("ts", t, said(t, p)), "right");
  const spy = "function solve(i){let s='';for(let o=globalThis;o;o=Object.getPrototypeOf(o))for(const k of Object.getOwnPropertyNames(o)){try{s+=k+String(o[k])}catch{}}if(s.includes('SECRET'+'-ANSWER'))return 'SECRET'+'-ANSWER';return s.length}";
  assert.equal(await verdict("ts", t, said(t, spy)), "a wrong value");
});
test("one answer is one program: only the last block under the task's name counts, and a cut off answer does not", async () => {
  const t = practice.find((t) => programs.ts[t.id].length), good = programs.ts[t.id][0], bad = `### ${t.name}\n\`\`\`\nfunction solve(){return 1}\n\`\`\``;
  assert.equal(await verdict("ts", t, { text: good, finished: true }), "right");
  assert.equal(await verdict("ts", t, { text: good, finished: false }), "cut off");
  assert.notEqual(await verdict("ts", t, { text: `${good}\n${bad}`, finished: true }), "right");
  assert.equal(await verdict("ts", t, { text: "I solved it. All tests pass.", finished: true }), "no answer");
  assert.notEqual(await verdict("tock", t, { text: good, finished: true }), "right"); // TypeScript is not tock
});
test("the reward and the exam's grader agree on programs already graded", async () => {
  const tries = lines(join(DATA, "tries.jsonl.gz")).filter((r) => byId.has(r.task) && r.program);
  for (const lang of ["tock", "ts"]) {
    const rows = tries.filter((r) => r.lang === lang).filter((_, i) => i % 61 === 0), got = await pay(lang, byId, rows.map((r) => said(byId.get(r.task), r.program)), 4);
    assert.deepEqual(rows.filter((r, i) => (got[i] === "right") !== r.solved).map((r) => `${r.task} ${r.why}`), [], lang); assert.ok(rows.some((r) => r.solved) && rows.some((r) => !r.solved));
  }
});
test("the rule is as it was frozen", () => {
  const R = JSON.parse(readFileSync(join(HERE, "result.json"), "utf8")); assert.equal(R.protocol, "tock-result/1"); assert.equal(R.copied.practice, practice.length); assert.equal(R.copied.exam, exam.length);
});
