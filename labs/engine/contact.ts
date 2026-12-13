import { advance, start, type Agent, type World } from "./ecology.ts";
import { validCode } from "./world-run.ts";

export type Task = { seed: number; examples: [number, number][] };
type Counts = { hits: number; total: number; baseline: number };
export type Score = { seed: number; map: string; heldOut: Counts; route: Counts };

const demonstrated = [0, 1, 2]; // North, east, south. West is held out.
const west = 3;
const identity = [0, 1, 2, 3];

// Keep only the last snapshot so trying another translation doesn't replay
// the same 120 generations. Neither public result exposes the snapshot.
let last: World | undefined;
function beforeContact(seed: number) {
  if (!Number.isInteger(seed) || seed < 1 || seed > 128) throw new RangeError("Expected a seed from 1 to 128");
  if (last?.seed === seed) return last;
  let world = start(seed);
  for (let i = 0; i < 120; i++) world = advance(world);
  last = world;
  return world;
}

function mostCommon(colony: Agent[], direction: number) {
  const counts = [0, 0, 0, 0];
  for (const agent of colony) counts[agent.send[direction]]++;
  return counts.indexOf(Math.max(...counts)); // Ties go to the lowest symbol.
}

export function task(seed: number): Task {
  return demonstrations(beforeContact(seed));
}

export function demonstrations({seed, a, b}: World): Task {
  return { seed, examples: demonstrated.map(d => [mostCommon(a, d), mostCommon(b, d)]) };
}

function count(senders: Agent[], receivers: Agent[], translation: number[]) {
  let heldOut = 0, route = 0;
  for (const sender of senders) {
    const first = translation[sender.send[west]];
    for (const receiver of receivers) {
      if (receiver.read[first] !== west) continue;
      heldOut++;
      // The same sender and receiver must succeed on both legs.
      for (const next of demonstrated) {
        if (receiver.read[translation[sender.send[next]]] === next) route++;
      }
    }
  }
  return { heldOut, route };
}

export function score(seed: number, map: string): Score {
  return deliveries(beforeContact(seed), map);
}

export function deliveries({seed, a, b}: World, map: string): Score {
  if (typeof map !== "string" || !validCode(map)) throw new RangeError("Expected a permutation of 0123");
  const forward = [...map].map(Number);
  const reverse = identity.map(symbol => forward.indexOf(symbol));
  const ab = count(a, b, forward), ba = count(b, a, reverse);
  const plainAB = count(a, b, identity), plainBA = count(b, a, identity);
  const total = a.length * b.length * 2;
  return {
    seed, map,
    heldOut: { hits: ab.heldOut + ba.heldOut, total, baseline: plainAB.heldOut + plainBA.heldOut },
    route: { hits: ab.route + ba.route, total: total * demonstrated.length, baseline: plainAB.route + plainBA.route },
  };
}

// One concrete exchange, always the first member of each population.
// Take copies so no caller can alter the cached simulation.
export function examplePair(seed: number) {
  const { a, b } = beforeContact(seed);
  return { send: a[0].send.slice(), read: b[0].read.slice() };
}
