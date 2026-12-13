import { train, encode, decode, TRAIN, TEST, latentExchange } from "./signals";
import { chooseSignals, stepPolicy } from "./question-model";
import { shuffledTraining, learnTranslation, selectMessages } from "./translate";

function task(seed: number) {
  const from = train(seed);
  const to = train(seed + 1);
  const pool = shuffledTraining(TRAIN, seed);
  const messages = pool.map(x => encode(from.sender, x));
  const read = Array.from({ length: 256 }, (_, i) => decode(to.receiver, i));
  function fit(indices: number[]) {
    const translate = learnTranslation(indices.map(i => [messages[i], encode(to.sender, pool[i])]));
    return (message: number) => read[translate(message)];
  }
  function reward(indices: number[]) {
    const predict = fit(indices);
    return messages.filter((m, i) => predict(m) === pool[i]).length / pool.length;
  }
  function evaluate(indices: number[]) {
    const predict = fit(indices);
    return TEST.filter(x => predict(encode(from.sender, x)) === x).length;
  }
  function exchange(indices: number[], index: number) {
    const sample = TEST[index];
    const pairs: [number, number][] = indices.map(i => [messages[i], encode(to.sender, pool[i])]);
    const translate = learnTranslation(pairs);
    const sent = encode(from.sender, sample);
    const delivered = translate(sent);
    const received = read[delivered];
    const continuous = latentExchange(from.sender, to.sender, to.receiver, TRAIN, TEST);
    return {
      sample, sent, delivered, received, pairs, peer: seed,
      vector: continuous.messages[index], latent: continuous.predictions[index], latentHits: continuous.hits,
    };
  }
  return { messages, reward, evaluate, exchange };
}

export function nextRound(generation: number, previous: number[]) {
  // Use independent, disjoint seed streams even over a long-running session.
  const seed = 10001 + (generation - 1) * 4;
  const training = task(seed);
  const weights = stepPolicy(previous, generation, training.reward, training.messages);
  const test = task(seed + 2);
  const indices = chooseSignals(weights, test.messages);
  const exchange = test.exchange(indices, (generation - 1) % TEST.length);
  return {
    ...exchange, timestamp: Date.now(), generation, weights, total: TEST.length,
    learned: test.evaluate(indices),
    fixed: test.evaluate(selectMessages(test.messages, 4)),
    random: test.evaluate([0, 1, 2, 3]),
  };
}
