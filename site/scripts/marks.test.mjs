import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ANSWERS, cellOf, DOUBLE, FAILED, SORT, STROKES, strokePath } from "../src/lib/marks.ts";

const bench = (file) => readFileSync(new URL("../../bench/wordless/" + file, import.meta.url), "utf8");

test("the programs on the tablet are one learner's answers, and the pale rows are the ones that work", () => {
  assert.deepEqual(ANSWERS, JSON.parse(bench("runs/ada/veiled-1.raw.md").match(/```json\n([\s\S]*?)```/)[1]));
  const { ok } = JSON.parse(bench("results.json")).find((r) => r.name === "ada" && r.arm === "veiled" && r.learner === 1);
  assert.equal(ok, ANSWERS.map((_, i) => (i === FAILED ? 0 : 1)).join(""));
});

test("46 of 48 with the examples, 0 of 48 with them scrambled", () => {
  const sum = (arm) => JSON.parse(bench("results.json")).filter((r) => r.arm === arm).reduce((s, r) => [s[0] + r.solved, s[1] + r.of], [0, 0]);
  assert.deepEqual([sum("veiled"), sum("scrambled")], [[46, 48], [0, 48]]);
});

test("the puzzle's two marks do in the bench what the page shows them doing", () => {
  const does = { [SORT]: (x) => [...x].sort((a, b) => a - b), [DOUBLE]: (x) => x.map((v) => v * 2) };
  const blocks = bench("runs/ada/veiled-1.prompt.md").split("\n\n").map((b) => b.split("\n")).filter(([h]) => /^[\u2800-\u28ff]$/.test(h) && does[cellOf(h)]);
  assert.equal(blocks.length, 2);
  for (const [mark, ...rows] of blocks) for (const row of rows) {
    const [a, b] = row.split(" -> ").map((x) => JSON.parse(x));
    assert.deepEqual(does[cellOf(mark)](a), b);
  }
  assert.deepEqual(does[DOUBLE](does[SORT]([4, 1, 3])), [2, 6, 8]);
});

test("eight strokes, all different, so no two messages share a mark", () => {
  assert.equal(new Set(STROKES.map(strokePath)).size, 8);
});
