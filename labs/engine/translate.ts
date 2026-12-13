// Fit eight binary classifiers from paired messages. Each predicts one bit
// from the bit (or its inverse) that agrees most on the training examples.
// This assumes a simple relationship between the codes. It can fail.
export function learnTranslation(examples: [number, number][]) {
  const rules = Array.from({ length: 8 }, (_, out) => {
    let best = -1, source = 0, flip = 0;
    for (let bit = 0; bit < 8; bit++) {
      let correlation = 0;
      for (const [a, b] of examples) {
        correlation += ((a >> bit) ^ (b >> out)) & 1 ? -1 : 1;
      }
      if (Math.abs(correlation) > best) {
        source = bit;
        flip = Number(correlation < 0);
        best = Math.abs(correlation);
      }
    }
    return { source, flip };
  });
  return (message: number) => rules.reduce((output, { source, flip }, i) =>
    output | ((((message >> source) & 1) ^ flip) << i), 0);
}

// Seed the sample order independently of network initialization. Use the
// same order for the random baseline and to break ties in active selection.
export function shuffledTraining(training: number[], seed: number) {
  const pool = training.slice();
  let state = seed + 699;
  for (let i = pool.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((state / 2 ** 32) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

// Pick indices using only sender messages. Start with a balanced byte.
// Compare later messages to the first to cancel any fixed bit inversions.
// Each group contains bit positions that still look identical. A split
// into a ones and b zeros resolves a*b previously ambiguous pairs.
export function selectMessages(messages: number[], n: number) {
  const selected: number[] = [];
  let groups = [Array.from({ length: 8 }, (_, i) => i)];
  while (selected.length < Math.min(n, messages.length)) {
    const base = selected.length ? messages[selected[0]] : 0;
    let best = -1, bestGain = -1;
    for (const [index, message] of messages.entries()) {
      if (selected.includes(index)) continue;
      const difference = message ^ base;
      let gain = 0;
      for (const group of groups) {
        let ones = 0;
        for (const bit of group) ones += (difference >> bit) & 1;
        gain += ones * (group.length - ones);
      }
      if (gain > bestGain) {
        bestGain = gain;
        best = index;
      }
    }
    if (selected.length) {
      const difference = messages[best] ^ base;
      groups = groups.flatMap(group => [0, 1].map(value =>
        group.filter(bit => ((difference >> bit) & 1) === value)
      )).filter(group => group.length);
    }
    selected.push(best);
  }
  return selected;
}
