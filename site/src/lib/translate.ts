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
