export type Genome = { law: number; goal: number; symbols: 1 | 2 | 4 | 8 };
export type Culture = { send: number[]; read: number[] };
export type Era = {
  genome: Genome;
  culture: Culture;
  heldOut: number[];
  initial: number;
  final: number;
  unseen: number;
  silent: number;
  muted: number;
  shuffled: number;
  training: number;
  initialTraining: number;
  silentTraining: number;
  novelty: number;
  score: number;
};

// Wolfram ordering. In abcde, apply the same rule to abc, bcd and cde.
export function future(law: number, x: number) {
  return ((law >> (x >> 2)) & 1) * 4
    + ((law >> ((x >> 1) & 7)) & 1) * 2
    + ((law >> (x & 7)) & 1);
}

export function target(genome: Genome, x: number) {
  return (genome.goal >> future(genome.law, x)) & 1;
}

const alphabets = [1, 2, 4, 8] as const;
const windows = Array.from({ length: 32 }, (_, x) => x);
type Draw = (n: number) => number;

function random(seed: number): Draw {
  return n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed * n / 2 ** 32);
  };
}

// For each shared center bit hold out a matching between the four private
// left and four private right contexts. Each view appears three times in train.
function split(draw: Draw) {
  const heldOut: number[] = [];
  for (let center = 0; center < 2; center++) {
    const left = [0, 1, 2, 3];
    for (let right = 0; right < 4; right++) {
      const [pair] = left.splice(draw(left.length), 1);
      heldOut.push(pair * 8 + center * 4 + right);
    }
  }
  return { heldOut, train: windows.filter(x => !heldOut.includes(x)) };
}

function founder(symbols: number, draw: Draw, old?: Culture): Culture {
  if (!old) return {
    send: Array.from({ length: 8 }, () => draw(symbols)),
    read: Array.from({ length: 8 * symbols }, () => draw(2)),
  };
  // Preserve surviving symbols and their interpretations. Fold lost messages
  // into the smaller vocabulary, initialize new meanings independently.
  return {
    send: old.send.map(m => m % symbols),
    read: Array.from({ length: symbols * 8 }, (_, i) => old.read[i] ?? draw(2)),
  };
}

function mutate(parent: Culture, symbols: number, draw: Draw): Culture {
  const send = parent.send.slice(), read = parent.read.slice();
  if (symbols > 1 && draw(3) === 0) {
    const i = draw(8);
    send[i] = (send[i] + 1 + draw(symbols - 1)) % symbols;
  } else {
    read[draw(read.length)] ^= 1;
  }
  return { send, read };
}

function predict(culture: Culture, x: number) {
  return culture.read[8 * culture.send[x >> 2] + (x & 7)];
}

function evolve(genome: Genome, previous: Culture | undefined, train: number[], draw: Draw) {
  const labels = train.map(x => target(genome, x));
  const votes = Array(8).fill(0);
  for (let i = 0; i < train.length; i++) votes[train[i] & 7] += labels[i];
  const silent = votes.map(n => Number(n >= 2));
  const silentTraining = train.filter((x, i) => silent[x & 7] === labels[i]).length / train.length;
  function fitness(culture: Culture) {
    let hits = 0;
    for (let i = 0; i < train.length; i++) {
      if (predict(culture, train[i]) === labels[i]) hits++;
    }
    return hits;
  }
  const { symbols } = genome;
  const ancestor = founder(symbols, draw, previous);
  let champion = ancestor;
  let best = fitness(ancestor);
  const initialTraining = best / train.length;
  // Keep one elite. Most of the founding population inherits the old code,
  // with a few independent pairs to allow a restart after the world changes.
  const population = Array.from({ length: 24 }, (_, i) =>
    i === 0 ? ancestor : i < 18 ? mutate(ancestor, symbols, draw) : founder(symbols, draw));
  for (let generation = 0; generation < 32; generation++) {
    const scores = population.map(fitness);
    for (let i = 0; i < population.length; i++) {
      if (scores[i] > best) {
        champion = population[i];
        best = scores[i];
      }
    }
    if (best === train.length || generation === 31) break;
    const parents = population.slice();
    population[0] = champion;
    for (let i = 1; i < population.length; i++) {
      let winner = draw(parents.length);
      for (let k = 1; k < 3; k++) {
        const j = draw(parents.length);
        if (scores[j] > scores[winner]) winner = j;
      }
      population[i] = mutate(parents[winner], symbols, draw);
    }
  }
  return { ancestor, culture: champion, training: best / train.length, initialTraining, silent, silentTraining };
}

function changed(old: Genome, draw: Draw): Genome {
  const edit = (n: number) => draw(2) ? n ^ (1 << draw(8)) : draw(256);
  return {
    law: draw(3) ? edit(old.law) : old.law,
    goal: draw(3) ? edit(old.goal) : old.goal,
    symbols: draw(2) ? alphabets[draw(4)] : old.symbols,
  };
}

// Treat a label inversion as the same task. A signature uses only train rows.
function distance(signature: number, archive: number[]) {
  let nearest = 12;
  for (const prior of archive) {
    let differences = 0;
    for (let bits = signature ^ prior; bits; bits &= bits - 1) differences++;
    nearest = Math.min(nearest, differences, 24 - differences);
  }
  return nearest / 12;
}

function integer(x: number, max: number) {
  return Number.isInteger(x) && x >= 0 && x <= max;
}

export function discover(genome: Genome, seed: number, rounds: number, inherited?: Culture): Era[] {
  if (!integer(genome?.law, 255) || !integer(genome.goal, 255) || !alphabets.includes(genome.symbols)) {
    throw new RangeError("Expected byte rules and an alphabet of 1, 2, 4 or 8 symbols.");
  }
  if (!integer(seed, 0xffffffff) || !integer(rounds, 64) || rounds < 1) {
    throw new RangeError("Expected a 32-bit unsigned seed and 1 to 64 rounds.");
  }
  if (inherited !== undefined) {
    if (!Array.isArray(inherited?.send) || !Array.isArray(inherited?.read)
      || inherited.send.length !== 8 || !alphabets.some(n => inherited.read.length === 8 * n)
      || !Array.from(inherited.send).every(m => integer(m, inherited.read.length / 8 - 1))
      || !Array.from(inherited.read).every(y => integer(y, 1))) {
      throw new RangeError("Invalid inherited sender or receiver table.");
    }
  }
  const draw = random(seed);
  const { train, heldOut } = split(draw);
  const archive: number[] = [];
  const eras: Era[] = [];
  let current = { ...genome };
  let previous = inherited;
  for (let era = 0; era < rounds; era++) {
    const candidates = [];
    for (let attempt = 0; attempt < 64 + 65536 && candidates.length < 8; attempt++) {
      // If all 64 random proposals were constant or already archived,
      // scan the finite rule space until the first eligible task.
      if (attempt >= 64 && candidates.length) break;
      const proposal = attempt >= 64
        ? { law: (attempt - 64) >> 8, goal: (attempt - 64) & 255, symbols: current.symbols }
        : era ? changed(current, draw) : current;
      const signature = train.reduce((bits, x) => 2 * bits + target(proposal, x), 0);
      const novelty = distance(signature, archive);
      if (era && (signature === 0 || signature === 0xffffff || !novelty)) continue;
      const pair = evolve(proposal, previous, train, draw);
      const progress = pair.training - pair.initialTraining;
      // The silent receiver sees each private view three times. Its maximum
      // possible error is 1/3, hence the factor of three on signal value.
      const value = 3 * Math.max(0, pair.training - pair.silentTraining);
      const score = 0.3 * pair.training + 0.2 * progress + 0.3 * value + 0.2 * novelty;
      candidates.push({ genome: proposal, signature, novelty, score, ...pair });
      if (!era) break;
    }
    if (!candidates.length) throw new Error("No novel training task remains.");
    const winner = candidates.reduce((best, c) => c.score > best.score ? c : best);
    const { signature, novelty, score, ancestor, culture, silent, initialTraining, training, silentTraining } = winner;
    current = winner.genome;
    previous = culture;
    archive.push(signature);

    // Report only after selection. For the shuffle, preserve the shared
    // center bit and average over all four assignments of the sender's private bits.
    const exact = (input: number[], answer: (x: number) => number) =>
      input.filter(x => answer(x) === target(current, x)).length / input.length;
    let shuffled = 0;
    for (let left = 0; left < 4; left++) {
      shuffled += exact(windows, x => predict(culture, 8 * left + (x & 7))) / 4;
    }
    eras.push({
      genome: current, culture, heldOut: heldOut.slice(), novelty, score, initialTraining, training, silentTraining,
      initial: exact(windows, x => predict(ancestor, x)),
      final: exact(windows, x => predict(culture, x)),
      unseen: exact(heldOut, x => predict(culture, x)),
      silent: exact(windows, x => silent[x & 7]),
      muted: exact(windows, x => culture.read[x & 7]),
      shuffled,
    });
  }
  return eras;
}
