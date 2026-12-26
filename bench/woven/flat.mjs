// Which questions can be answered without a weave inside a weave? A search over flat programs, by what they do and not by how they are spelled.
// It runs before any learner. "None found" means none inside these bounds, not that none exists.
//   node bench/woven/flat.mjs          prints what it finds, in about a minute
import { fileURLToPath } from "node:url";
import { apply, held } from "../nested/world.mjs";
import { inputs } from "../wordless/world.mjs";

const D = Array.from({ length: 19 }, (_, i) => i - 9), LISTS = [...inputs(77, 6, 4), [], [3], [-4, 6]], J = JSON.stringify;
const num = { inc: (x) => x + 1, dbl: (x) => x * 2, neg: (x) => 0 - x, sq: (x) => x * x }, is = { even: (x) => x % 2 === 0, pos: (x) => x > 0, big: (x) => x > 5 }, tests = Object.keys(is);
const list = { ...Object.fromEntries(Object.entries(num).map(([k, f]) => [k, (l) => l.map(f)])), rev: (l) => [...l].reverse(), sort: (l) => [...l].sort((a, b) => a - b), tail: (l) => l.slice(1) }, keeps = Object.fromEntries(tests.map((t) => [`keep ${t}`, (l) => l.filter(is[t])]));
const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Every line of steps up to a length, as [names, what it gives on each of some lists]. `end` steps can only come last. */
function lines(steps, most, on, end = {}) {
  let row = [[[], on]]; const all = [...row];
  for (let i = 0; i < most; i++) { row = row.flatMap(([n, v]) => Object.entries(steps).map(([k, f]) => [[...n, k], v.map(f)])); all.push(...row); }
  return [...all, ...(Object.keys(end).length ? all.flatMap(([n, v]) => Object.entries(end).map(([k, f]) => [[...n, k], v.map(f)])) : [])];
}
/** Parts whose results, one after another, make the wanted lists. Any number of parts up to four. */
function join(rows, want, most = 4) {
  const go = (at, left) => {
    if (at.every((a, i) => a === want[i].length)) return []; if (!left) return null;
    for (const [n, v] of rows) { if (v.every((o) => !o.length) || !v.every((o, i) => o.length <= want[i].length - at[i] && o.every((x, j) => x === want[i][at[i] + j]))) continue; const more = go(at.map((a, i) => a + v[i].length), left - 1); if (more) return [n, ...more]; }
    return null;
  };
  return go(want.map(() => 0), most);
}
const NUMS = (() => { let row = [[[], (x) => x]]; const all = [...row]; for (let i = 0; i < 5; i++) { row = row.flatMap(([n, f]) => Object.entries(num).map(([k, g]) => [[...n, k], (x) => g(f(x))])); all.push(...row); } return all; })(), upTo = (n) => NUMS.filter(([s]) => s.length <= n);
/** One line of steps on numbers that takes every pair from its first to its second. */
const line = (pairs, most) => NUMS.find(([n, f]) => n.length <= most && pairs.every(([z, t]) => f(z) === t))?.[0];
const loop = (z, exit, out, bodies) => { for (let i = 0; i < 60; i++) { if (is[exit](z)) return out(z); const b = bodies.find(([t]) => !t || is[t](z)); if (!b) return undefined; z = b[1](z); if (Math.abs(z) > 1e6) return undefined; } return undefined; };

/** given-mae: plain steps, then one owner that reaches to the end. A keep can only be the last mark of a part, but parts done in turn put one anywhere. */
function mae(q) {
  const want = LISTS.map((l) => apply(q, l)), straight = lines({ ...list, ...keeps }, 4, LISTS).find(([, v]) => v.every((o, i) => eq(o, want[i]))); if (straight) return ["line", straight[0]];
  for (const [p, v] of lines(list, 2, LISTS)) { const parts = join(lines(list, 3, v, keeps), want); if (parts) return ["join", p, parts]; }
  const T = D.map((x) => apply(q, [x])); if (!T.every((t) => t.length === 1) || !LISTS.every((l, i) => eq(want[i], l.flatMap((x) => apply(q, [x]))))) return null;
  for (const [p, f] of upTo(3)) for (const t of tests) {
    const z = D.map((x, i) => [f(x), T[i][0]]), yes = z.filter(([a]) => is[t](a)), no = z.filter(([a]) => !is[t](a)), a = line(yes, 5);
    const body = upTo(5).find(([, g]) => z.every(([s, want]) => loop(s, t, (x) => x, [[null, g]]) === want)); if (body) return ["loop", p, t, body[0]];
    if (a) { const b = join(lines(list, 3, no.map(([s]) => [s]), keeps), no.map(([, w]) => [w])); if (b) return ["choice", p, t, a, b]; }
  }
  return null;
}
/** given-rue: steps and flat weaves can follow each other. Tried: one weave with steps around it, two weaves in a row on single numbers, and a join before or after one of those. */
const ORDERS = tests.flatMap((a) => [[a], ...tests.filter((b) => b !== a).flatMap((b) => [[a, b], ...tests.filter((c) => c !== a && c !== b).map((c) => [a, b, c])])]);
function choice(pairs, most) {
  const seen = new Map(); for (const [z, t] of pairs) { if (z === undefined || (seen.has(z) && seen.get(z) !== t)) return null; seen.set(z, t); }
  const all = [...seen], one = line(all, most); if (one) return ["line", one];
  for (const o of ORDERS) { const parts = [...o, null].map((g, k) => line(all.filter(([z]) => (!g || is[g](z)) && !o.slice(0, k).some((h) => is[h](z))), most)); if (parts.every(Boolean)) return ["choice", o, parts]; }
  return null;
}
const short = upTo(1), BODIES = [...short.map(([n, f]) => [[null, f, n]]), ...tests.flatMap((t) => short.flatMap(([n, f]) => short.map(([m, g]) => [[t, f, n], [null, g, m]])))];
const LOOPS = tests.flatMap((t) => upTo(2).flatMap(([n, out]) => BODIES.map((b) => [["loop", t, n, b.map(([s, , m]) => [s, m])], (z) => loop(z, t, out, b)])));
const CHOICES = tests.flatMap((t) => upTo(2).flatMap(([n, f]) => upTo(2).map(([m, g]) => [["choice", t, n, m], (z) => (is[t](z) ? f(z) : g(z))])));
const FIRST = (() => { const all = new Map(); for (const [p, f] of upTo(1)) for (const [n, g] of [...LOOPS, ...CHOICES]) { const v = D.map((x) => g(f(x))); if (!v.includes(undefined) && !all.has(J(v))) all.set(J(v), [[p, n], new Map(D.map((x, i) => [x, v[i]]))]); } return [...all.values()]; })();
function rue(q) {
  const want = LISTS.map((l) => apply(q, l)), steps = { ...list, ...keeps }, straight = lines(steps, 4, LISTS).find(([, v]) => v.every((o, i) => eq(o, want[i]))); if (straight) return ["line", straight[0]];
  for (const [p, v] of lines(steps, 1, LISTS)) { const parts = join(lines(steps, 3, v), want); if (parts) return ["join", p, parts]; }
  const T = D.map((x) => apply(q, [x])), alone = T.every((t) => t.length === 1) && LISTS.every((l, i) => eq(want[i], l.flatMap((x) => apply(q, [x]))));
  if (alone) {
    const t = T.map((x) => x[0]), one = choice(D.map((x, i) => [x, t[i]]), 4); if (one) return one;
    for (const [n, g] of FIRST) { const last = choice(D.map((x, i) => [g.get(x), t[i]]), 3); if (last) return [n, last]; }
    for (const [n, g] of FIRST) for (const [m, h] of LOOPS) if (D.every((x, i) => h(g.get(x)) === t[i])) return [n, m];
    return null;
  }
  // One weave on single numbers, then a join. Then a join of two lines, then one choice.
  for (const [n, g] of FIRST) { const parts = join(lines(steps, 2, LISTS.map((l) => l.map((x) => g.get(x)))), want, 3); if (parts) return [n, "join", parts]; }
  const rows = lines(list, 3, LISTS).filter(([, v]) => v.every((o, i) => o.length * 2 === want[i].length));
  for (const [n, a] of rows) for (const [m, b] of rows) { const last = choice(LISTS.flatMap((_, i) => [...a[i], ...b[i]].map((z, j) => [z, want[i][j]])), 3); if (last) return ["join", [n, m], last]; }
  return null;
}
export const search = { "given-mae": mae, "given-rue": rue };
/** The questions for which no flat program was found. */
export const deep = (run) => held.flatMap((q, k) => (search[run](q) ? [] : [k + 1]));
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [run, f] of Object.entries(search)) held.forEach((q, k) => console.log(run, k + 1, J(f(q))));
