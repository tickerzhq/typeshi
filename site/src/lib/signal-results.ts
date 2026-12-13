import { decode, encode, TEST, TRAIN, train } from "./signals";
import { learnTranslation, selectMessages, shuffledTraining } from "./translate";

// Replay at build time. Each ordered sender/receiver swap uses the same test patterns.
export function signalResults() {
  const inputs = Array.from({ length: 256 }, (_, i) => i);
  const pairs = Array.from({ length: 20 }, (_, i) => {
    const { sender, receiver } = train(i + 1);
    return {
      send: inputs.map(x => encode(sender, x)),
      read: inputs.map(x => decode(receiver, x)),
    };
  });
  const row = (label: string) => ({ label, exact: 0, total: 0, perfect: 0, pairings: 0 });
  const partners = row("Original partners");
  const strangers = row("Strangers");
  const random = row("4 random replies");
  const chosen = row("4 chosen replies");
  const full = row(`All ${TRAIN.length} replies`);
  for (const [i, a] of pairs.entries()) {
    const pool = shuffledTraining(TRAIN, i + 1);
    const selected = selectMessages(pool.map(x => a.send[x]), 4).map(index => pool[index]);
    for (const b of pairs) {
      const score = (result: ReturnType<typeof row>, examples?: number[]) => {
        const translate = examples
          ? learnTranslation(examples.map(x => [a.send[x], b.send[x]]))
          : (message: number) => message;
        const match = (x: number) => b.read[translate(a.send[x])] === x;
        result.exact += TEST.filter(match).length;
        result.total += TEST.length;
        result.perfect += Number(inputs.every(match));
        result.pairings++;
      };
      if (a === b) {
        score(partners);
      } else {
        score(strangers);
        score(random, pool.slice(0, 4));
        score(chosen, selected);
        score(full, pool);
      }
    }
  }
  return {
    pairs: partners.pairings, swaps: strangers.pairings, train: TRAIN.length, test: TEST.length,
    patterns: inputs.length, rows: [partners, strangers, random, chosen, full],
  };
}
