import assert from "node:assert/strict";
import test from "node:test";
import { TRAIN, TEST, train, latentExchange } from "../src/lib/signals.ts";

test("the receiver sees magnitudes right up to the final light decisions", () => {
  const sender = new Float64Array(64);
  for (let i = 0; i < 8; i++) sender[i * 8 + i] = 1;
  sender[9] = 2;
  const receiver = new Float64Array(64);
  receiver[0] = 1;
  receiver[1] = 0.75;
  // The first two activations sum to 1 − 0.75 × 2 < 0 on the first input.
  // Hard thresholding anywhere in transit would give 1 − 0.75 > 0.
  for (const examples of [[], TRAIN]) {
    const result = latentExchange(sender, sender, receiver, examples, [1, 2]);
    assert.deepEqual(result.messages[0], [1, -2, -1, -1, -1, -1, -1, -1]);
    assert.deepEqual(result.predictions.map(x => x & 1), [0, 1]);
  }
});

test("fit only on supplied examples, even when they are rank deficient", () => {
  const a = train(1);
  const b = train(2);
  const exchange = (examples, inputs = TEST) => latentExchange(a.sender, b.sender, b.receiver, examples, inputs);
  const raw = exchange([]);
  const aligned = exchange(TRAIN);
  assert.equal(raw.hits, 0);
  assert.equal(aligned.hits, 64);
  assert.deepEqual(aligned.messages, raw.messages);
  assert.equal(aligned.messages[0].length, 8);
  assert.ok(aligned.messages.flat().every(Number.isFinite));
  const one = exchange([TRAIN[0], TRAIN[0]]);
  assert.ok(one.hits < aligned.hits);
  assert.deepEqual(one.predictions, TEST.map(pattern => exchange([TRAIN[0], TRAIN[0]], [pattern]).predictions[0]));
});

test("continuous channel across 20 seeds and 380 ordered swaps on 64 unseen patterns", t => {
  const pairs = Array.from({ length: 20 }, (_, i) => train(i + 1));
  const counts = { partners: 0, direct: 0, aligned: 0, perfect: 0 };
  for (const a of pairs) {
    for (const b of pairs) {
      const raw = latentExchange(a.sender, b.sender, b.receiver, [], TEST);
      if (a === b) {
        counts.partners += raw.hits;
        continue;
      }
      const adapted = latentExchange(a.sender, b.sender, b.receiver, TRAIN, TEST);
      counts.direct += raw.hits;
      counts.aligned += adapted.hits;
      counts.perfect += Number(adapted.hits === TEST.length);
    }
  }
  t.diagnostic(JSON.stringify({ ...counts, pairedTests: pairs.length * TEST.length, total: 380 * TEST.length }));
  assert.deepEqual(counts, { partners: 1258, direct: 84, aligned: 23902, perfect: 228 });
});
