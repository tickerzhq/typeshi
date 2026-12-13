// A shared linear scorer chooses one source message at a time. Compare each
// candidate with the selected bytes, and with their combined bitwise parity.
// A correlation counts matching bits minus differing bits, scaled to [-1, 1].
export const featureNames = [
  "Agreement", "Absolute agreement", "Parity agreement", "Absolute parity agreement",
];

const correlation = Array.from({ length: 256 }, (_, byte) => {
  let count = 0;
  for (let i = 0; i < 8; i++) count += (byte >> i) & 1;
  return 1 - count / 4;
});

export function initialPolicy() {
  return featureNames.map(() => 0);
}

// Ties go to the earliest index, so zero weights reproduce a random sample
// when the caller supplies a shuffled training pool.
export function chooseSignals(weights: number[], messages: number[]) {
  const chosen: number[] = [];
  let parity = 0;
  while (chosen.length < Math.min(4, messages.length)) {
    let best = -1, highest = -Infinity;
    for (let i = 0; i < messages.length; i++) {
      if (chosen.includes(i)) continue;
      let signed = 0, absolute = 0;
      for (const j of chosen) {
        const agreement = correlation[messages[i] ^ messages[j]];
        signed += agreement;
        absolute += Math.abs(agreement);
      }
      const joint = correlation[messages[i] ^ parity];
      const score = weights[0] * signed + weights[1] * absolute
        + weights[2] * joint + weights[3] * Math.abs(joint);
      if (score > highest) {
        highest = score;
        best = i;
      }
    }
    chosen.push(best);
    parity ^= messages[best];
  }
  return chosen;
}

// Antithetic evolution strategy. Reward both sides of each perturbation on
// the same training task. Only the scalar reward difference reaches the update.
export function stepPolicy(weights: number[], generation: number,
  reward: (indices: number[]) => number, messages: number[]) {
  const directions = 4;
  let seed = Math.imul(generation, 2654435761);
  const change = initialPolicy();
  for (let i = 0; i < directions; i++) {
    const direction = weights.map(() => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 31 - 1;
    });
    const probe = (sign: number) => reward(chooseSignals(
      weights.map((w, j) => w + sign * direction[j]), messages));
    const gain = probe(1) - probe(-1);
    for (let j = 0; j < change.length; j++) change[j] += gain * direction[j];
  }
  return weights.map((w, j) => w + change[j] / directions);
}
