import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { execute, same } from "../wordless/run.mjs";
import { held, hidden } from "../nested/world.mjs";
import { gradeAnswer } from "../unfenced/run.mjs";
import { seedOf } from "../nested/run.mjs";
import { flags, gate, judged, load, prompts } from "../grammar/run.mjs";
import { ANSWERS, ARMS, DEEP, LANGUAGES, limited, reading, regrade, shape, unweave, woven, wrote } from "../woven/run.mjs";
import { deep } from "../woven/flat.mjs";

const at = (p) => fileURLToPath(new URL(p, import.meta.url)), page = readFileSync(at("../woven/README.md"), "utf8");
const examples = (run) => load(run).programs, nested = (run) => examples(run).filter((p) => woven(run, p).depth > 1);

test("every question can be said in both languages, in marks the examples use", () => {
  for (const run of LANGUAGES) {
    const inv = load(run), marks = new Set(inv.programs.join("")); assert.deepEqual(gate(inv), [], run); assert.equal(ANSWERS[run].length, held.length);
    assert.deepEqual(gradeAnswer(inv, "given", 0, "source", "```json\n" + JSON.stringify(ANSWERS[run]) + "\n```").ok, held.map(() => true), run);
    for (const p of ANSWERS[run]) assert.ok([...p].every((c) => marks.has(c)), p);
    // The four of bench/grammar are the same four.
    const ours = JSON.parse(readFileSync(at(`../grammar/runs/${run}/ours.json`), "utf8")).right; for (const [q, p] of Object.entries(ours)) assert.equal(ANSWERS[run][q - 1], p);
  }
});
test("neither language counts parts, by our reading or the judge's", () => { for (const run of LANGUAGES) { const j = judged(run); assert.deepEqual([j.ours, j.judge], [[], []]); assert.ok(flags(load(run)).length <= 1); } });
test("the search finds no flat answer for the questions of depth, and one for every other", () => { for (const run of LANGUAGES) { assert.deepEqual(deep(run), DEEP[run], run); assert.ok(page.includes(`| \`${run}\` | ${DEEP[run].join(", ")} |`)); } });
test("the way a program is read is the way the interpreter runs it", () => {
  // The parts of a join, lifted out and run alone, give what the whole gives.
  for (const run of LANGUAGES) {
    const jobs = [], checks = [];
    for (const p of [...examples(run), ...ANSWERS[run]].filter((p) => p[0] === "&")) { const { parts, after } = unweave(run, [...p]); assert.ok(parts.length > 1); assert.equal(after.length, 0); for (const l of hidden(3)) { checks.push([p, jobs.length, parts.length]); jobs.push([p, l], ...parts.map((x) => [x.join(""), l])); } }
    const out = execute(load(run).source, jobs); assert.ok(checks.length > 100); for (const [p, i, n] of checks) assert.ok(same(out[i], out.slice(i + 1, i + 1 + n).flat()), p);
  }
  assert.deepEqual(unweave("given-rue", [..."?%.?*-/"]), { width: 3, bars: 2, parts: [["%", "*"], [".", "-"]], after: ["/"] });
  assert.deepEqual(woven("given-mae", "+*-"), { depth: 0, returns: false }); assert.deepEqual(woven("given-mae", "%*-"), { depth: 1, returns: false }); assert.deepEqual(woven("given-mae", "=+.=*-"), { depth: 1, returns: true }); assert.deepEqual(woven("given-mae", "=&.=*.=^+"), { depth: 2, returns: true });
  assert.equal(nested("given-mae").length, 7); assert.equal(nested("given-rue").length, 3); assert.ok(page.includes("only three of the 32 examples have a weave inside a weave, against seven"));
});
test("no answer of depth has the shape of an example, and each holds a weave inside a weave", () => {
  for (const run of LANGUAGES) { const seen = new Set(examples(run).map((p) => shape(run, p))); for (const q of DEEP[run]) { const p = ANSWERS[run][q - 1]; assert.ok(!seen.has(shape(run, p)), p); assert.ok(woven(run, p).depth > 1, p); } }
});
test("the reading follows the rules written before the run", () => {
  const row = (run, arm, ok, stopped = false) => ({ run, arm, ok, stopped }), all = "1".repeat(16), none = "0".repeat(16), plain = "1".repeat(8) + "0".repeat(8), shallow = plain + "1101" + "0000", half = "1".repeat(4) + "0".repeat(4) + "1010" + "1100";
  const rows = (veiled, jumbled = none, scrambled = none, late = {}) => LANGUAGES.flatMap((run) => [...Array.from({ length: 4 }, (_, i) => (i < (late.veiled ?? 0) ? row(run, "veiled", none, true) : row(run, "veiled", veiled))), ...Array.from({ length: ARMS.jumbled }, () => row(run, "jumbled", jumbled, late.jumbled)), row(run, "scrambled", scrambled, late.scrambled)]), says = (...x) => reading(rows(...x)).says;
  assert.equal(says(all), "learned"); assert.equal(says(half), "learned"); assert.equal(says(plain), "learned flat, not at depth"); assert.equal(says(plain + "1101" + "0001"), "learned flat, not at depth"); assert.equal(says(shallow), "learned flat, not at depth"); assert.equal(says("1".repeat(7) + "0".repeat(9)), "not learned");
  assert.equal(says(all, plain), "solved, but not shown to come from the order of the marks"); assert.equal(says(all, "1".repeat(7) + "0".repeat(9)), "learned"); assert.match(says(all, none, "11" + "0".repeat(14)), /control failed/); assert.equal(says(all, none, "1" + "0".repeat(15)), "learned");
  // A control that ran out of time proves nothing, and a learner that did is not taken for one that could not.
  assert.equal(says(all, none, none, { jumbled: true }), "learned, with no word on the order of the marks"); assert.match(says(all, none, none, { scrambled: true }), /nothing is read/); assert.equal(says(all, none, none, { veiled: 3 }), "not shown, and running out of time could be why"); assert.equal(says(none, none, none, { veiled: 1 }), "not learned");
  assert.throws(() => reading(rows(all).slice(1)), /does not have every/); assert.equal(rows(all).length, 14); assert.deepEqual(reading(rows(all)).each["given-rue"].asked, { solved: 64, combined: 32, deep: 12 });
  assert.ok(limited("the command failed: usage limit reached")); assert.ok(!limited("the reply was empty"));
});
