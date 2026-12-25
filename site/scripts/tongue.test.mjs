import assert from "node:assert/strict";
import test from "node:test";
import { agreed, clean, hand, invent, LETTERS, mark, read } from "../src/lib/tongue.ts";

const last = (seed) => invent(seed).at(-1);

test("a pair starts by misunderstanding and ends by reading nearly every letter", () => {
  let whole = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const steps = invent(seed), end = agreed(steps.at(-1), steps.at(-1));
    assert.ok(agreed(steps[0], steps[0]) < 8 && end >= LETTERS.length - 2, `seed ${seed}: ${end}`);
    whole += end === LETTERS.length;
  }
  assert.ok(whole >= 55, `${whole} of 60 pairs read every letter`);
});

test("a stranger reads no better than chance", () => {
  let right = 0;
  for (let seed = 1; seed <= 60; seed++) right += agreed(last(seed), last(seed + 500_000));
  assert.ok(right / 60 < 2, `${right / 60} letters of ${LETTERS.length}`);
});

test("text is cut to what the pair can say, and spaces are not messages", () => {
  assert.equal(clean("  Héllo,  WORLD! It\u2019s"), "hllo, world it's");
  const t = last(3);
  assert.equal(read(t, t, "hello stranger"), "hello stranger");
});

test("no letter leaves a blank mark once a pair has learned", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const t = last(seed), flip = hand(t);
    for (const c of LETTERS) assert.notEqual(mark(t, c) ^ flip, 0, `seed ${seed}, ${c}`);
  }
});
