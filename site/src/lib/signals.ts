// Two independent 8×8 layers. In the forward pass only eight hard decisions
// cross the channel. The only training target is the original light pattern.
export const ROUNDS = 20;
const RATE = 0.06;

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function shuffle<T>(xs: T[], next: () => number) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

// No bias terms, so inverting every light also inverts the preactivations.
// Split complementary pairs together to keep that shortcut out of the test.
const pairs = shuffle(Array.from({ length: 128 }, (_, i) => i), random(237));
const patterns = pairs.flatMap(x => [x, x ^ 255]);
export const TRAIN = patterns.slice(0, 192);
export const TEST = patterns.slice(192);

function lights(pattern: number) {
  return Float64Array.from({ length: 8 }, (_, i) => (pattern >> i) & 1 ? 1 : -1);
}

function project(weights: Float64Array, input: Float64Array, output: Float64Array) {
  for (let i = 0; i < 8; i++) {
    let sum = 0;
    for (let j = 0; j < 8; j++) sum += weights[i * 8 + j] * input[j];
    output[i] = sum;
  }
}

function threshold(weights: Float64Array, input: number) {
  const output = new Float64Array(8);
  project(weights, lights(input), output);
  let pattern = 0;
  for (let i = 0; i < 8; i++) if (output[i] >= 0) pattern |= 1 << i;
  return pattern;
}

export function encode(sender: Float64Array, world: number) {
  return threshold(sender, world);
}

export function decode(receiver: Float64Array, signal: number) {
  return threshold(receiver, signal);
}

export function train(seed: number, rounds = ROUNDS) {
  const next = random(seed);
  const init = () => Float64Array.from({ length: 64 }, () => 0.3 * (2 * next() - 1));
  const sender = init();
  const receiver = init();
  const inputs = TRAIN.map(lights);
  const raw = new Float64Array(8);
  const signal = new Float64Array(8);
  const error = new Float64Array(8);

  for (let epoch = 0; epoch < rounds; epoch++) {
    for (const input of shuffle(inputs, next)) {
      project(sender, input, raw);
      for (let i = 0; i < 8; i++) signal[i] = raw[i] >= 0 ? 1 : -1;
      project(receiver, signal, error);
      for (let i = 0; i < 8; i++) error[i] -= input[i];

      // SGD on half the sum of squared errors. Backpropagate through the
      // receiver's original weights before updating each column in place.
      for (let j = 0; j < 8; j++) {
        let gradient = 0;
        for (let i = 0; i < 8; i++) {
          gradient += receiver[i * 8 + j] * error[i];
          receiver[i * 8 + j] -= RATE * error[i] * signal[j];
        }
        // Clipped straight-through estimator for the sender's binary step.
        if (Math.abs(raw[j]) >= 1) continue;
        gradient *= RATE;
        for (let i = 0; i < 8; i++) sender[j * 8 + i] -= gradient * input[i];
      }
    }
  }
  return { sender, receiver };
}

export function scores(sender: Float64Array, receiver: Float64Array) {
  const exact = (worlds: number[]) => worlds.filter(w => decode(receiver, encode(sender, w)) === w).length;
  return { train: exact(TRAIN), test: exact(TEST) };
}

// Fit a linear adapter on shared examples. X and Y are the two senders'
// raw activations, before either network converts them to binary signals.
function fitAdapter(sender: Float64Array, targetSender: Float64Array, examples: number[]) {
  const rows = Array.from({ length: 8 }, () => new Float64Array(16));
  const source = new Float64Array(8);
  const target = new Float64Array(8);
  for (const pattern of examples) {
    const input = lights(pattern);
    project(sender, input, source);
    project(targetSender, input, target);
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        rows[i][j] += source[i] * source[j];
        rows[i][8 + j] += source[i] * target[j];
      }
    }
  }

  // Solve (XᵀX + λI) A = XᵀY. Ridge makes the left side positive definite
  // even if the examples do not span the space. Store Aᵀ for project().
  for (let i = 0; i < 8; i++) rows[i][i] += 1e-6;
  for (let i = 0; i < 8; i++) {
    const pivot = rows[i][i];
    for (let j = i; j < 16; j++) rows[i][j] /= pivot;
    for (let k = 0; k < 8; k++) {
      if (k === i) continue;
      const factor = rows[k][i];
      for (let j = i; j < 16; j++) rows[k][j] -= factor * rows[i][j];
    }
  }
  const adapter = new Float64Array(64);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) adapter[i * 8 + j] = rows[j][8 + i];
  }
  return adapter;
}

// Compare these same small networks over a wider channel of eight real
// numbers. Empty examples bypass the adapter for an unaligned control.
export function latentExchange(
  sender: Float64Array,
  targetSender: Float64Array,
  receiver: Float64Array,
  examples: number[],
  inputs: number[],
): { hits: number; messages: number[][]; predictions: number[] } {
  const adapter = examples.length ? fitAdapter(sender, targetSender, examples) : null;
  const raw = new Float64Array(8);
  const aligned = new Float64Array(8);
  const output = new Float64Array(8);
  const messages: number[][] = [];
  const predictions = inputs.map(pattern => {
    project(sender, lights(pattern), raw);
    messages.push(Array.from(raw));
    if (adapter) project(adapter, raw, aligned);
    project(receiver, adapter ? aligned : raw, output);
    let prediction = 0;
    for (let i = 0; i < 8; i++) if (output[i] >= 0) prediction |= 1 << i;
    return prediction;
  });
  const hits = predictions.filter((prediction, i) => prediction === inputs[i]).length;
  return { hits, messages, predictions };
}
