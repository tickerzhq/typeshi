import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { answers, FILE, grade, jobs, flipped, plan, readAnswer, rows, verdict } from "../nested/families.mjs";

const at = (f) => new URL(`../nested/${f}`, import.meta.url), read = (f) => readFileSync(at(f), "utf8");

test("the other companies' models see what the first learners saw, one question at a time", () => {
  const { prompts, jobs: list, models } = jobs("full"), arms = plan.stages.full.arms;
  assert.equal(models.length, 3); assert.equal(list.length, 64 * (7 + 4 + 4));
  assert.equal(new Set(list.map((q) => JSON.stringify(q))).size, list.length);
  for (const run of plan.languages) for (const arm of Object.keys(arms)) {
    if (run.startsWith("free") && /jumbled|scrambled/.test(arm)) continue; // those were never asked of the first learners
    const first = read(`runs/${run}/${arm}-1.prompt.md`), see = first.split("\n\nNow the other way")[0];
    for (let q = 1; q <= 16; q++) {
      const [mine, rest] = prompts[`${run}/${arm}/${q}`].split("\n\nNow the other way"), block = rest.split("\n\n")[1];
      assert.equal(mine, see); assert.equal(block.split("\n").length, 8); assert.ok(first.includes(`\n\n(${q})\n${block}\n\n`));
    }
  }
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
test("a right answer to one question counts for that question only", () => {
  const right = readAnswer(read("runs/given-cor/veiled-1.raw.md")), ask = (q, p) => rows([{ model: "m", prompt: `given-cor/veiled/${q}`, learner: 1, text: `x\n\`\`\`json\n${JSON.stringify([p])}\n\`\`\``, finish: "end_turn", tokens_out: 1 }])[0].ok;
  assert.ok(ask(12, right[11])); assert.ok(!ask(12, right[0])); assert.ok(!ask(3, undefined));
});
test("the flip test sees a real gap and none where there is none", () => {
  const make = (ok) => plan.languages.flatMap((run) => Array.from({ length: 5 }, (_, q) => ({ run, q, ok })));
  assert.ok(flipped(make(true), make(false), 2000) < 0.01); assert.equal(flipped(make(true), make(true), 200), 1);
});
test("the committed table is the saved answers graded again", { skip: !existsSync(FILE) }, () => {
  const r = rows(answers());
  assert.deepEqual(JSON.parse(read("families.results.json")), JSON.parse(JSON.stringify({ verdict: verdict(r), rows: r })));
});
