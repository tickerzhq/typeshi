import assert from "node:assert/strict";
import test from "node:test";
import { TRAIN, TEST, ROUNDS, train, encode, decode, scores } from "../src/lib/signals.ts";

test("the split holds out whole patterns and their complements", () => {
  assert.equal(TRAIN.length, 192);
  assert.equal(TEST.length, 64);
  assert.deepEqual([...TRAIN, ...TEST].sort((a, b) => a - b), Array.from({ length: 256 }, (_, i) => i));
  for (const pattern of TEST) assert.ok(!TRAIN.includes(pattern ^ 255));
});

test("training is repeatable, uses only TRAIN and preserves the split", () => {
  const original = TRAIN.slice();
  const pair = train(1, ROUNDS);
  assert.deepEqual(TRAIN, original);
  const heldOut = TEST.splice(0);
  try {
    assert.deepEqual(train(1, ROUNDS), pair);
  } finally {
    TEST.push(...heldOut);
  }
  assert.notDeepEqual(train(2, ROUNDS), pair);
  const initial = train(1, 0);
  assert.notDeepEqual(initial.sender, pair.sender);
  assert.notDeepEqual(initial.receiver, pair.receiver);
});

test("the receiver reconstructs a whole pattern from one byte with no sender state", () => {
  const { sender, receiver } = train(1);
  const bytes = TEST.map(world => encode(sender, world));
  assert.deepEqual(bytes, [...Uint8Array.from(bytes)]);
  assert.notDeepEqual(bytes, TEST);
  const decoder = structuredClone(receiver);
  sender.fill(0);
  assert.deepEqual(bytes.map(signal => decode(decoder, signal)), TEST);
  const other = train(2).receiver;
  assert.ok(bytes.every((signal, i) => decode(other, signal) !== TEST[i]));
});

test("replay 20 seeds on the same held-out split and swap every ordered pair of partners", () => {
  const teams = Array.from({ length: 20 }, (_, i) => train(i + 1));
  let before = 0;
  let after = 0;
  let strangers = 0;
  for (const [i, { sender, receiver }] of teams.entries()) {
    const init = train(i + 1, 0);
    before += scores(init.sender, init.receiver).test;
    const result = scores(sender, receiver);
    assert.equal(result.train, TRAIN.length);
    after += result.test;
    for (const other of teams) {
      if (other.receiver !== receiver) strangers += scores(sender, other.receiver).test;
    }
  }
  assert.equal(before, 4);
  assert.equal(after, 1258);
  assert.equal(strangers, 84);
});
