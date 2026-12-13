import assert from "node:assert/strict";
import test from "node:test";
import { train, encode, decode, TEST, TRAIN } from "../src/lib/signals.ts";
import { learnTranslation, selectMessages, shuffledTraining } from "../src/lib/translate.ts";

test("learn the mapping only from pairs of signals on training patterns", () => {
  const turn = (x) => ((x >> 1) | ((x & 1) << 7)) ^ 147;
  const translate = learnTranslation(TRAIN.map(x => [x, turn(x)]));
  assert.deepEqual(TEST.map(translate), TEST.map(turn));
});

test("the same shuffled training pool supplies both four-example policies", () => {
  const original = TRAIN.slice();
  const pool = shuffledTraining(TRAIN, 1);
  assert.deepEqual(TRAIN, original);
  assert.deepEqual(pool, shuffledTraining(TRAIN, 1));
  assert.notDeepEqual(pool, shuffledTraining(TRAIN, 2));
  assert.deepEqual(new Set(pool), new Set(TRAIN));
  assert.deepEqual(pool.slice(0, 4), [121, 134, 172, 87]);
  const { sender } = train(1);
  const messages = pool.map(x => encode(sender, x));
  const chosen = selectMessages(messages, 4);
  assert.deepEqual(chosen.map(i => pool[i]), [121, 87, 244, 64]);
  assert.deepEqual(selectMessages([], 4), []);
  assert.deepEqual(selectMessages([15, 15, 15], 4), [0, 1, 2]);
  assert.deepEqual(selectMessages(messages, 0), []);
});

test("compare all 380 ordered stranger pairs on held-out patterns and all 256 worlds", t => {
  const worlds = Array.from({ length: 256 }, (_, i) => i);
  const pairs = Array.from({ length: 20 }, (_, i) => train(i + 1));
  const sent = pairs.map(({ sender }) => worlds.map(x => encode(sender, x)));
  const read = pairs.map(({ receiver }) => worlds.map(x => decode(receiver, x)));
  const counts = {};
  let partners = 0;
  for (const [i, from] of sent.entries()) {
    partners += TEST.filter(x => read[i][from[x]] === x).length;
    const pool = shuffledTraining(TRAIN, i + 1);
    const chosen = selectMessages(pool.map(x => from[x]), 4).map(k => pool[k]);
    for (const [j, to] of sent.entries()) {
      if (i === j) continue;
      const translators = {
        none: x => x,
        random: learnTranslation(pool.slice(0, 4).map(x => [from[x], to[x]])),
        selected: learnTranslation(chosen.map(x => [from[x], to[x]])),
        mispaired: learnTranslation(chosen.map((x, k) => [from[x], to[chosen[(k + 1) % 4]]])),
        all: learnTranslation(pool.map(x => [from[x], to[x]])),
      };
      for (const [policy, convert] of Object.entries(translators)) {
        const match = x => read[j][convert(from[x])] === x;
        const heldOut = TEST.filter(match).length;
        const count = counts[policy] ??= { exact: 0, perfect: 0 };
        count.exact += heldOut;
        count.perfect += Number(worlds.every(match));
        if (i === 0 && j === 1) {
          const first = { none: [0, 0], random: [0, 8], selected: [64, 256], mispaired: [0, 0], all: [64, 256] };
          assert.deepEqual([heldOut, worlds.filter(match).length], first[policy]);
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({ partners, pairedTests: pairs.length * TEST.length, counts, total: 380 * TEST.length }));
  assert.equal(partners, 1258);
  assert.deepEqual(counts, {
    none: { exact: 84, perfect: 0 },
    random: { exact: 4978, perfect: 19 },
    selected: { exact: 23902, perfect: 228 },
    mispaired: { exact: 0, perfect: 0 },
    all: { exact: 23902, perfect: 228 },
  });
});
