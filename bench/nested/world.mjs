// The behaviours, as code nobody but the grader sees. A model only ever gets input and output lists.
// A step is a name, or [name, ...parts], and a part can be a whole program.
import { inputs } from "../wordless/world.mjs";

const is = { pos: (x) => x > 0, even: (x) => x % 2 === 0, big: (x) => x > 5 };
const each = (f) => (l) => l.map(f), atoms = {
  inc: each((x) => x + 1), dbl: each((x) => x * 2), neg: each((x) => 0 - x), sq: each((x) => x * x),
  rev: (l) => [...l].reverse(), sort: (l) => [...l].sort((a, b) => a - b), tail: (l) => l.slice(1),
};
const forms = {
  keep: (l, p) => l.filter(is[p]),
  pick: (l, p, yes, no) => l.flatMap((x) => walk(is[p](x) ? yes : no, [x])),
  rep: (l, n, body) => { for (let i = 0; i < n; i++) l = walk(body, l); return l; },
  until: (l, p, body) => l.map((x) => { for (let i = 0; !is[p](x); i++) { if (i > 99) throw new Error("never ends"); [x] = walk(body, [x]); } return x; }),
  both: (l, a, b) => [...walk(a, l), ...walk(b, l)],
};
export const walk = (program, l) => program.reduce((v, s) => (typeof s === "string" ? atoms[s](v) : forms[s[0]](v, ...s.slice(1))), l);
export const apply = (program, l) => walk(program, l).map((x) => x + 0);

// sq, tail and "more than five" are never shown alone. No shown program has a condition, a repeat or a pair inside another one.
export const train = [
  ["inc"], ["dbl"], ["neg"], ["rev"], ["sort"], [["keep", "even"]], [["keep", "pos"]],
  ["inc", "sq"], ["sort", "tail"], [["keep", "big"], "rev"],
  [["pick", "even", ["dbl"], ["neg"]]], [["pick", "pos", ["inc"], ["dbl"]]], [["pick", "big", ["neg"], ["sq"]]], [["pick", "pos", ["inc", "dbl"], ["neg"]]],
  [["rep", 3, ["inc"]]], [["rep", 2, ["dbl"]]], [["rep", 2, ["tail"]]], [["rep", 2, ["inc", "dbl"]]],
  [["both", ["rev"], ["sort"]]], [["both", ["neg"], ["dbl"]]], [["both", ["tail"], [["keep", "even"]]]], [["both", ["inc", "dbl"], ["rev"]]],
  [["until", "even", ["inc"]]], [["until", "big", ["inc"]]], ["dbl", ["until", "big", ["inc"]], "rev"], [["pick", "even", ["dbl"], ["neg"]], "sort"],
];
export const held = [
  // new parts in a form that was shown
  [["pick", "even", ["sq"], ["inc"]]], [["pick", "pos", ["neg"], ["inc", "dbl"]]], [["rep", 3, ["tail"]]], [["rep", 2, ["inc", "sq"]]],
  [["both", ["sort"], ["neg"]]], [["both", [["keep", "pos"]], ["rev", "tail"]]], [["until", "pos", ["inc"]]], ["sort", ["rep", 2, ["tail"]], "neg"],
  // one form inside another, which no shown program does
  [["pick", "big", [["rep", 2, ["dbl"]]], ["neg"]]], [["rep", 2, [["pick", "even", ["inc"], ["dbl"]]]]], [["both", [["pick", "pos", ["dbl"], ["neg"]]], ["sort"]]],
  [["rep", 2, [["both", ["inc"], ["neg"]]]]], [["pick", "even", [["until", "big", ["inc"]]], ["neg"]]], [["both", [["rep", 3, ["inc"]]], [["until", "even", ["inc"]]]]],
  [["pick", "pos", [["pick", "even", ["dbl"], ["neg"]]], ["sq"]]], [["keep", "even"], ["both", [["rep", 2, ["dbl"]]], ["rev"]]],
];
export const NESTED = 8; // held[8] onward

export const shown = (k) => inputs(1100 + k, 6, 6), asked = (k) => inputs(1500 + k, 8, 5), hidden = (k) => [...inputs(1900 + k, 24), [], [3], [-4], [6], [0]];

// Every program of one form, alone or with one plain step before or after it. Used to check that no question has a second answer.
export function* rivals() {
  const plain = [...Object.keys(atoms), ...Object.keys(is).map((p) => ["keep", p])], num = ["inc", "dbl", "neg", "sq"];
  const seqs = (s) => [...s.map((a) => [a]), ...s.flatMap((a) => s.map((b) => [a, b]))], n = [[], ...seqs(num)], l = [[], ...seqs(plain)], ps = Object.keys(is);
  const units = [...plain];
  for (const p of ps) { for (const a of n) for (const b of n) units.push(["pick", p, a, b]); for (const a of n) if (a.length) units.push(["until", p, a]); }
  for (const c of [2, 3]) for (const a of l) if (a.length) units.push(["rep", c, a]);
  for (const a of l) for (const b of l) units.push(["both", a, b]);
  for (const u of units) { yield [u]; for (const a of plain) { yield [a, u]; yield [u, a]; } }
}
// Every straight line of plain steps, up to a length: what a language with one symbol per operation can say.
export function* lines(most) {
  const plain = [...Object.keys(atoms), ...Object.keys(is).map((p) => ["keep", p])]; let row = [[]];
  for (let i = 0; i < most; i++) { row = row.flatMap((p) => plain.map((a) => [...p, a])); yield* row; }
}
