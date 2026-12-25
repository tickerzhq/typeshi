import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { answers, FILE, grade, jobs, permuted, plan, readAnswer, rows, verdict } from "../nested/families.mjs";

const at = (f) => new URL(`../nested/${f}`, import.meta.url), read = (f) => readFileSync(at(f), "utf8");

test("the other companies' models get the very prompts the first learners got", () => {
  const { prompts, jobs: list } = jobs("full");
  assert.equal(list.length, 300);
  for (const run of plan.languages) for (const arm of ["veiled", "source"]) assert.equal(prompts[`${run}/${arm}`], read(`runs/${run}/${arm}-1.prompt.md`));
  for (const arm of ["jumbled", "scrambled"]) assert.equal(prompts[`given-cor/${arm}`], read(`runs/given-cor/${arm}-1.prompt.md`));
});
test("answers the first learners gave get the scores they had", () => {
  const was = JSON.parse(read("results.json"));
  for (const r of was) assert.equal(grade(r.run, r.arm, read(`runs/${r.run}/${r.arm}-${r.learner}.raw.md`)).ok.map(Number).join(""), r.ok, `${r.run} ${r.arm} ${r.learner}`);
});
test("one rule reads every answer, and no answer solves nothing", () => {
  assert.deepEqual(readAnswer('so\n```json\n["a","b"]\n```\nwhere [1, 2] was'), ["a", "b"]);
  assert.deepEqual(readAnswer('first ["x"] then ["a", "b"] done'), ["a", "b"]);
  assert.deepEqual(readAnswer("lists like [1,2] and nothing else"), []);
  assert.ok(grade("given-cor", "veiled", "").ok.every((x) => x === false));
});
test("the shuffle test sees a real gap and none where there is none", () => {
  const make = (ok) => plan.languages.flatMap((run) => Array.from({ length: 5 }, () => ({ run, ok })));
  assert.ok(permuted(make("1111000000000000"), make("0000000000000000"), 2000) < 0.01);
  assert.equal(permuted(make("1111000000000000"), make("1111000000000000"), 200), 1);
});
test("the committed table is the saved answers graded again", { skip: !existsSync(FILE) }, () => {
  const r = rows(answers());
  assert.deepEqual(JSON.parse(read("families.results.json")), JSON.parse(JSON.stringify({ verdict: verdict(r), rows: r })));
});
