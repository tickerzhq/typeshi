import assert from "node:assert/strict";
import test from "node:test";
import { discover, future, target } from "../src/lib/genesis.ts";

const genome = { law: 110, goal: 150, symbols: 2 };
const inputs = Array.from({ length: 32 }, (_, i) => i);

test("neighborhoods use Wolfram bit order and the goal reads the next three bits", () => {
  for (const x of inputs) {
    assert.equal(future(240, x), x >> 2); // left neighbor
    assert.equal(future(204, x), (x >> 1) & 7); // center
    assert.equal(future(170, x), x & 7); // right neighbor
    assert.equal(future(90, x), (x >> 2) ^ (x & 7));
    for (let i = 0; i < 8; i++) {
      assert.equal(target({ ...genome, goal: 1 << i }, x), Number(future(genome.law, x) === i));
    }
  }
});

test("replay an identical search, including its prefix and the requested first world", () => {
  const eras = discover(genome, 1, 6);
  assert.deepEqual(eras[0].genome, genome);
  assert.deepEqual(discover(genome, 1, 3), eras.slice(0, 3));
  assert.deepEqual(discover(genome, 1, 6), eras);
  assert.notDeepEqual(discover(genome, 2, 6), eras);
  assert.equal(eras.length, 6);
  for (const key of ["law", "goal", "symbols"]) {
    assert.ok(new Set(eras.map(era => era.genome[key])).size > 1);
  }
});

test("check the private views, the holdout, the signal controls and training-only ranking", () => {
  const eras = discover(genome, 17, 8);
  const archive = [];
  for (const era of eras) {
    const { genome, heldOut, culture } = era;
    const { send, read } = culture;
    assert.equal(send.length, 8);
    assert.equal(read.length, 8 * genome.symbols);
    assert.ok(send.every(m => Number.isInteger(m) && m >= 0 && m < genome.symbols));
    assert.ok(read.every(y => y === 0 || y === 1));
    assert.deepEqual(heldOut, eras[0].heldOut);
    assert.equal(new Set(heldOut.map(x => x >> 2)).size, 8);
    assert.equal(new Set(heldOut.map(x => x & 7)).size, 8);
    const train = inputs.filter(x => !heldOut.includes(x));
    const answer = x => target(genome, x);
    const accuracy = (xs, fn) => xs.filter(x => fn(x) === answer(x)).length / xs.length;
    const predict = x => read[8 * send[x >> 2] + (x & 7)];
    const silent = x => Number(train.filter(y => (y & 7) === (x & 7) && answer(y)).length >= 2);
    assert.equal(era.training, accuracy(train, predict));
    assert.equal(era.unseen, accuracy(heldOut, predict));
    assert.equal(era.final, accuracy(inputs, predict));
    assert.equal(era.silent, accuracy(inputs, silent));
    assert.equal(era.silentTraining, accuracy(train, silent));
    assert.equal(era.muted, accuracy(inputs, x => read[x & 7]));
    const shuffled = inputs.flatMap(x => inputs.filter(y => (x & 7) === (y & 7)).map(y => predict(y) === answer(x)));
    assert.equal(era.shuffled, shuffled.filter(Boolean).length / shuffled.length);
    const labels = train.map(answer);
    const distances = archive.map(old => old.filter((y, i) => y !== labels[i]).length);
    const nearest = Math.min(12, ...distances, ...distances.map(d => 24 - d));
    assert.ok(nearest > 0);
    assert.equal(era.novelty, nearest / 12);
    archive.push(labels);
    assert.ok(era.training >= era.initialTraining);
    const value = 3 * Math.max(0, era.training - era.silentTraining);
    assert.equal(era.score, 0.3 * era.training + 0.2 * (era.training - era.initialTraining)
      + 0.3 * value + 0.2 * era.novelty);
  }
});

test("inherit the last champion across shrinking and growing alphabets", () => {
  const old = discover({ ...genome, symbols: 4 }, 8, 1)[0].culture;
  const copy = structuredClone(old);
  for (const symbols of [1, 2, 4, 8]) {
    const [era] = discover({ ...genome, symbols }, 42, 1, old);
    const expected = x => old.read[8 * (old.send[x >> 2] % symbols) + (x & 7)];
    assert.equal(era.initial, inputs.filter(x => expected(x) === target(genome, x)).length / 32);
    if (symbols === 1) assert.equal(era.final, era.shuffled);
  }
  assert.deepEqual(old, copy);
});

test("discover nonconstant tasks and compare evolved messages to receiver-only and shuffled baselines", t => {
  const rows = [];
  for (let seed = 1; seed <= 12; seed++) {
    const eras = discover({ law: 0, goal: 0, symbols: 1 }, seed, 6);
    assert.equal(eras.length, 6);
    for (const era of eras.slice(1)) {
      assert.equal(new Set(inputs.map(x => target(era.genome, x))).size, 2);
      rows.push(era);
    }
  }
  const mean = key => rows.reduce((sum, era) => sum + era[key], 0) / rows.length;
  const keys = ["initial", "final", "unseen", "silent", "muted", "shuffled"];
  t.diagnostic(JSON.stringify(Object.fromEntries(keys.map(key => [key, mean(key)]))));
  for (const control of ["initial", "silent", "shuffled"]) assert.ok(mean("final") > mean(control));
});

test("reject bad rules, dimensions, seeds, budgets and malformed cultures", () => {
  for (const bad of [{ law: -1 }, { goal: 256 }, { law: 1.25 }, { symbols: 3 }]) {
    assert.throws(() => discover({ ...genome, ...bad }, 1, 1), RangeError);
  }
  for (const [seed, rounds] of [[-1, 1], [2 ** 32, 1], [0, 0], [1, 65], [11, 2.1]]) {
    assert.throws(() => discover(genome, seed, rounds), RangeError);
  }
  const table = Array(8).fill(0);
  for (const bad of [null, {}, { send: table, read: [] }, { send: table.with(1, 1), read: table },
    { send: table, read: table.with(2, 2) }, { send: Array(8), read: table }]) {
    assert.throws(() => discover(genome, 1, 1, bad), RangeError);
  }
});
