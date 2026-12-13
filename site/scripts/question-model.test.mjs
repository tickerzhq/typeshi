import assert from "node:assert/strict";
import test from "node:test";
import { chooseSignals, featureNames, initialPolicy, stepPolicy } from "../src/lib/question-model.ts";
import { train, encode, decode, TEST, TRAIN } from "../src/lib/signals.ts";
import { learnTranslation, selectMessages, shuffledTraining } from "../src/lib/translate.ts";

test("ties preserve pool order and selection never repeats an index", () => {
  const weights = initialPolicy();
  assert.equal(weights.length, featureNames.length);
  assert.deepEqual(chooseSignals(weights, []), []);
  assert.deepEqual(chooseSignals(weights, [1, 1, 1]), [0, 1, 2]);
  const pool = Object.freeze(shuffledTraining(TRAIN, 2));
  assert.deepEqual(chooseSignals(weights, pool), [0, 1, 2, 3]);
  assert.deepEqual(chooseSignals([1, 2, 3, 4], [3, 3, 3, 3, 3]), [0, 1, 2, 3]);
});

test("updates are deterministic and follow the reward", () => {
  const weights = Object.freeze(initialPolicy());
  const messages = Object.freeze(shuffledTraining(TRAIN, 1));
  const update = reward => stepPolicy(weights, 1, reward, messages);
  const prefer = indices => messages[indices[0]] / 256;
  const next = update(prefer);
  assert.deepEqual(update(() => 1), weights);
  assert.notDeepEqual(next, weights);
  assert.deepEqual(update(prefer), next);
  assert.deepEqual(update(indices => 1 - prefer(indices)), next.map(w => -w));
});

function task(seed) {
  const from = train(seed);
  const to = train(seed + 1);
  const pool = shuffledTraining(TRAIN, seed);
  const messages = pool.map(x => encode(from.sender, x));
  const read = Array.from({ length: 256 }, (_, i) => decode(to.receiver, i));
  function fit(indices) {
    const translate = learnTranslation(indices.map(i => [messages[i], encode(to.sender, pool[i])]));
    return message => read[translate(message)];
  }
  function reward(indices) {
    const predict = fit(indices);
    return messages.filter((m, i) => predict(m) === pool[i]).length / pool.length;
  }
  function evaluate(indices) {
    const predict = fit(indices);
    return TEST.filter(x => predict(encode(from.sender, x)) === x).length;
  }
  return { messages, reward, evaluate };
}

test("freeze the trained policy before comparing new network seeds on unseen patterns", t => {
  let weights = initialPolicy();
  for (let n = 1; n <= 64; n++) {
    const { messages, reward } = task(10001 + 2 * (n - 1));
    weights = stepPolicy(weights, n, reward, messages);
  }
  Object.freeze(weights);
  const counts = { random: 0, fixed: 0, learned: 0, total: 0 };
  for (let i = 0; i < 64; i++) {
    const { messages, evaluate } = task(50001 + 2 * i);
    const selected = chooseSignals(weights, messages);
    assert.equal(new Set(selected).size, 4);
    counts.random += evaluate([0, 1, 2, 3]);
    counts.fixed += evaluate(selectMessages(messages, 4));
    counts.learned += evaluate(selected);
    counts.total += TEST.length;
  }
  t.diagnostic(JSON.stringify({ weights, counts }));
  assert.deepEqual(counts, { random: 698, fixed: 4054, learned: 4054, total: 4096 });
});
