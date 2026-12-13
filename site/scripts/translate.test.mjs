import assert from "node:assert/strict";
import test from "node:test";
import { train, encode, decode, TEST, TRAIN } from "../src/lib/signals.ts";
import { learnTranslation } from "../src/lib/translate.ts";

test("learn the mapping only from pairs of signals on training patterns", () => {
  const turn = (x) => ((x >> 1) | ((x & 1) << 7)) ^ 147;
  const translate = learnTranslation(TRAIN.map(x => [x, turn(x)]));
  assert.deepEqual(TEST.map(translate), TEST.map(turn));
});

test("compare partners, strangers and translations across 20 independent seeds", (t) => {
  const pairs = Array.from({ length: 20 }, (_, i) => train(i + 1));
  const messages = pairs.map(pair => Array.from({ length: 256 }, (_, x) => encode(pair.sender, x)));
  let partners = 0, strangers = 0, translated = 0, total = 0;
  for (const [a, from] of messages.entries()) {
    for (const [b, to] of messages.entries()) {
      const read = x => decode(pairs[b].receiver, x);
      if (a === b) {
        partners += TEST.filter(x => read(from[x]) === x).length;
        continue;
      }
      const convert = learnTranslation(TRAIN.map(x => [from[x], to[x]]));
      strangers += TEST.filter(x => read(from[x]) === x).length;
      translated += TEST.filter(x => read(convert(from[x])) === x).length;
      total += TEST.length;
    }
  }
  t.diagnostic(JSON.stringify({ partners, pairedTests: TEST.length * pairs.length, strangers, translated, total }));
  assert.ok(translated > 0.9 * total);
  assert.ok(strangers < 0.02 * total);
});
