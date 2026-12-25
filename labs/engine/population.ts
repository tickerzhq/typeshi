// A population with no shared language. Every agent starts with a mark of its own for the same thing. Each turn one agent says a
// mark it knows to a neighbour. If the neighbour knows it, both forget every other mark. If not, the neighbour adds it.
// This is the naming game (Baronchelli and others, 2006), on a grid.
export type Population = { wide: number; tall: number; knows: number[][]; random: () => number };

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gather(wide: number, tall: number, seed: number): Population {
  const next = random(seed);
  return { wide, tall, random: next, knows: Array.from({ length: wide * tall }, () => [1 + Math.floor(next() * 255)]) };
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** One round: as many conversations as there are agents. */
export function talk({ wide, tall, knows, random: next }: Population) {
  for (let k = 0; k < knows.length; k++) {
    const i = Math.floor(next() * knows.length), [dx, dy] = SIDES[Math.floor(next() * 4)], x = (i % wide) + dx, y = Math.floor(i / wide) + dy;
    if (x < 0 || y < 0 || x >= wide || y >= tall) continue;
    const j = y * wide + x, said = knows[i][Math.floor(next() * knows[i].length)];
    if (knows[j].includes(said)) { knows[i] = [said]; knows[j] = [said]; } else knows[j].push(said);
  }
}

/** The mark each agent would say, the languages still spoken, and the most common one. */
export function census({ knows }: Population) {
  const speakers = new Map<number, number>();
  for (const [first] of knows) speakers.set(first, (speakers.get(first) ?? 0) + 1);
  const [most] = [...speakers].sort((a, b) => b[1] - a[1])[0];
  return { languages: speakers.size, most, speakers };
}
