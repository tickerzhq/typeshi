import assert from "node:assert/strict";
import test from "node:test";
import { score, task } from "../src/lib/contact.ts";
import { historyFor, original } from "../src/lib/world-run.ts";

test("only three pre-contact examples are visible, with ties broken by lowest symbol", () => {
  assert.deepEqual(task(1), { seed: 1, examples: [[3, 1], [2, 3], [1, 2]] });
  // B's most common symbol can repeat. Expose what the colony actually sends.
  assert.deepEqual(task(66), { seed: 66, examples: [[2, 1], [0, 2], [1, 1]] });
  // At seed 103, exactly 40 agents in B use symbol 1 for north and 40 use 2.
  assert.deepEqual(task(103), { seed: 103, examples: [[1, 1], [2, 3], [0, 0]] });
  const edit = task(103);
  edit.examples[0][0] = 3;
  assert.deepEqual(task(103).examples[0], [1, 1]);
});

// Independent replay from the same generation a visitor can inspect on /world.
// Evaluate whole paths, including the return direction via a reverse lookup.
function replay(seed, map) {
  const { a, b } = historyFor({ ...original, seed, contact: 120 })[120].world;
  const paths = [[3], [3, 0], [3, 1], [3, 2]];
  const heldOut = { hits: 0, total: 0, baseline: 0 };
  const route = { ...heldOut };
  for (const left of a) {
    for (const right of b) {
      for (const path of paths) {
        const counts = path.length === 1 ? heldOut : route;
        counts.total += 2;
        if (path.every(d => right.read[map[left.send[d]]] === d)) counts.hits++;
        if (path.every(d => left.read[map.indexOf(String(right.send[d]))] === d)) counts.hits++;
        if (path.every(d => right.read[left.send[d]] === d)) counts.baseline++;
        if (path.every(d => left.read[right.send[d]] === d)) counts.baseline++;
      }
    }
  }
  return { seed, map, heldOut, route };
}

test("all ordered pairs and routes match an independent replay with asymmetric maps", () => {
  for (const [seed, map] of [[2, "2031"], [128, "3012"], [1, "1302"]]) {
    assert.deepEqual(score(seed, map), replay(seed, map));
  }
  assert.deepEqual(score(2, "2031"), {
    seed: 2, map: "2031",
    heldOut: { hits: 12013, total: 12800, baseline: 156 },
    route: { hits: 35344, total: 38400, baseline: 0 },
  });
});

test("identity is its own baseline and each route requires both steps", () => {
  const plain = score(1, "0123");
  const translated = score(1, "0231");
  for (const key of ["heldOut", "route"]) {
    assert.equal(plain[key].hits, plain[key].baseline);
    assert.equal(plain[key].hits, translated[key].baseline);
  }
  assert.equal(plain.heldOut.hits, translated.heldOut.hits);
  assert.ok(plain.route.hits < translated.route.hits);
});

test("reject seeds outside the challenge and any non-permutation", () => {
  for (const seed of [0, 129, -1, 1.5, NaN, Infinity, "1", null]) {
    assert.throws(() => task(seed), RangeError);
    assert.throws(() => score(seed, "0123"), RangeError);
  }
  for (const map of ["", "1000", "0124", "320", "0123 ", "0123\n", 1023, null, ["0123"]]) {
    assert.throws(() => score(1, map), RangeError);
  }
});
