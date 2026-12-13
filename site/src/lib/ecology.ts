// Directions are up, right, down, left. Signal values have no assigned meaning.
export type Agent = {
  send: number[];
  read: number[];
  parent: number;
  mutated: boolean;
  migrant: boolean;
};

export type World = {
  seed: number;
  generation: number;
  a: Agent[];
  b: Agent[];
  stateA: number;
  stateB: number;
};

const size = 80;
const radius = 6;
const mutationRate = 0.12;

// Mulberry32. Each ring carries its own state so a snapshot is replayable.
function random(state: number) {
  return {
    next(n: number) {
      state = (state + 0x6d2b79f5) >>> 0;
      let x = Math.imul(state ^ (state >>> 15), state | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return Math.floor(((x ^ (x >>> 14)) >>> 0) * n / 2 ** 32);
    },
    state: () => state,
  };
}

export function start(seed: number): World {
  function found(state: number) {
    const rng = random(state);
    const table = () => [rng.next(4), rng.next(4), rng.next(4), rng.next(4)];
    const agents = Array.from({ length: size }, (_, parent) => ({
      send: table(), read: table(), parent, mutated: false, migrant: false,
    }));
    return { agents, state: rng.state() };
  }
  const a = found(seed);
  const b = found(seed ^ 0x9e3779b9);
  return { seed, generation: 0, a: a.agents, b: b.agents, stateA: a.state, stateB: b.state };
}

function reproduce(agents: Agent[], state: number) {
  const rng = random(state);
  const fitness = new Uint8Array(size);
  // Visit each neighboring pair once. Both get credit for every success
  // over all four food directions with each partner taking each role.
  for (let i = 0; i < size; i++) {
    const a = agents[i];
    for (let offset = 1; offset <= radius; offset++) {
      const j = (i + offset) % size;
      const b = agents[j];
      let hits = 0;
      for (let d = 0; d < 4; d++) {
        if (b.read[a.send[d]] === d) hits++;
        if (a.read[b.send[d]] === d) hits++;
      }
      fitness[i] += hits;
      fitness[j] += hits;
    }
  }
  // A local tournament at each position. Random draw order breaks ties.
  const children = agents.map((_, i) => {
    const draw = () => (i + size - radius + rng.next(2 * radius + 1)) % size;
    let parent = draw();
    for (let k = 1; k < 4; k++) {
      const candidate = draw();
      if (fitness[candidate] > fitness[parent]) parent = candidate;
    }
    const send = agents[parent].send.slice();
    const read = agents[parent].read.slice();
    const mutated = rng.next(100) < 100 * mutationRate;
    if (mutated) {
      const table = rng.next(2) ? send : read;
      const entry = rng.next(4);
      table[entry] = (table[entry] + 1 + rng.next(3)) % 4;
    }
    return { send, read, parent, mutated, migrant: false };
  });
  return { agents: children, state: rng.state() };
}

export function advance(world: World): World {
  const a = reproduce(world.a, world.stateA);
  const b = reproduce(world.b, world.stateB);
  return {
    seed: world.seed, generation: world.generation + 1,
    a: a.agents, b: b.agents, stateA: a.state, stateB: b.state,
  };
}

// Only this operation crosses rings. A migrant's parent is in the other
// ring at the same index. No selection or mutation occurs during the swap.
export function exchange(world: World): World {
  function swap(home: Agent[], away: Agent[]) {
    return home.map((_, parent) => {
      const migrant = parent % 20 < 10;
      const source = (migrant ? away : home)[parent];
      return { ...source, parent, mutated: false, migrant };
    });
  }
  return { ...world, generation: world.generation + 1, a: swap(world.a, world.b), b: swap(world.b, world.a) };
}

function counts(agents: Agent[]) {
  const sent = new Uint8Array(16);
  const read = new Uint8Array(16);
  let self = 0;
  for (const agent of agents) {
    for (let i = 0; i < 4; i++) {
      sent[4 * i + agent.send[i]]++;
      read[4 * agent.read[i] + i]++;
      if (agent.read[agent.send[i]] === i) self++;
    }
  }
  return { sent, read, self };
}

// Products of counts at each (direction, signal) give exact totals across
// ordered pairs. Remove self-play within a ring, include both ways across.
export function measure(world: World) {
  const a = counts(world.a), b = counts(world.b);
  let withinA = -a.self, withinB = -b.self, across = 0, shuffled = 0;
  for (let i = 0; i < 16; i++) {
    withinA += a.sent[i] * a.read[i];
    withinB += b.sent[i] * b.read[i];
    across += a.sent[i] * b.read[i] + b.sent[i] * a.read[i];
    // Replay both directions of contact with the messages shuffled over
    // food locations. The four cyclic shifts cover every assignment of a
    // single message to a location equally often, just like all 24 permutations.
    for (let shift = 0; shift < 4; shift++) {
      const j = (i + 4 * shift) % 16;
      shuffled += a.sent[j] * b.read[i] + b.sent[j] * a.read[i];
    }
  }
  const trials = 4 * size * (size - 1);
  return {
    a: withinA / trials,
    b: withinB / trials,
    cross: across / (8 * size * size),
    chance: shuffled / (4 * 8 * size * size),
  };
}
