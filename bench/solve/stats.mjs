// Is a difference more than noise? The tasks are the sample: each arm answered the same ones, so the test is paired by task.
import { rng } from "./tasks/kit.mjs";
/** Programs solved per task, over an arm's learners. */
export const perTask = (learners) => Object.keys(learners[0]).map((t) => learners.filter((r) => r[t].solved).length);
/** Exact two-sided sign-flip test: how often random signs on the task differences give a sum at least this far from 0. */
export function signFlip(diffs) {
  let dist = new Map([[0, 1]]);
  for (const d of diffs) { if (!d) continue; const next = new Map(); for (const [s, p] of dist) for (const x of [s + d, s - d]) next.set(x, (next.get(x) ?? 0) + p / 2); dist = next; }
  const seen = Math.abs(diffs.reduce((a, b) => a + b, 0));
  return [...dist].reduce((a, [s, p]) => a + (Math.abs(s) >= seen ? p : 0), 0);
}
export function compare(what, a, b) {
  const x = perTask(a.learners), y = perTask(b.learners), n = Math.min(a.learners.length, b.learners.length), d = x.map((v, i) => v - y[i]);
  return { what, difference: d.reduce((p, q) => p + q, 0), of: n * d.length, tasksBetter: d.filter((v) => v > 0).length, tasksWorse: d.filter((v) => v < 0).length, p: +signFlip(d).toFixed(4) };
}
/** The comparisons fixed in protocol.json. The first is the primary one, the rest are for reading. */
export function summary(arms, gens, P) {
  const last = gens.at(-1), pairs = [[last, "v0"], ...gens.slice(0, -1).map((g) => [g, "v0"]), ...gens.slice(1).map((g, i) => [g, gens[i]]), [last, "scrambled"], [last, "ts"], ["v0", "ts"], ["notes", "v0"], [last, "notes"]];
  return pairs.filter(([a, b]) => arms[a] && arms[b] && arms[a].learners.length === P.learners && arms[b].learners.length === P.learners).map(([a, b], i) => ({ primary: i === 0 && a === last && b === "v0", ...compare(`${a} against ${b}`, arms[a], arms[b]) }));
}
/** Power by simulation: tasks differ in difficulty (logit spread `spread`), and the better arm shifts every task's log odds by one amount. */
export function power({ tasks, learners, base, gain, spread = 1.5, taskSpread = 0.7, runs = 1500, seed = 1 }) {
  const r = rng(seed), gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), inv = (x) => 1 / (1 + Math.exp(-x));
  const Z = Array.from({ length: 4000 }, () => [gauss(), gauss()]);
  const centre = (p, s) => { let lo = -12, hi = 12; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, q = Z.reduce((a, [z, w]) => a + inv(m + s(z, w)), 0) / Z.length; if (q < p) lo = m; else hi = m; } return lo; };
  const a = centre(base, (z) => spread * z), b = centre(base + gain, (z, w) => spread * z + taskSpread * w);
  let hits = 0;
  for (let k = 0; k < runs; k++) { const d = Array.from({ length: tasks }, () => { const z = gauss(), w = gauss(), p = inv(a + spread * z), q = inv(b + spread * z + taskSpread * w); let n = 0; for (let i = 0; i < learners; i++) n += (r() < q) - (r() < p); return n; }); if (d.reduce((x, y) => x + y, 0) > 0 && signFlip(d) < 0.05) hits++; }
  return hits / runs;
}
if (process.argv[1] === new URL(import.meta.url).pathname) for (const learners of [3, 4]) for (const base of [0.3, 0.5, 0.65]) console.log(`${learners} learners, 24 tasks, base ${base}:`, [0, 0.08, 0.1, 0.12, 0.15, 0.18, 0.2, 0.25].map((gain) => `+${Math.round(gain * 100)} points ${Math.round(100 * power({ tasks: 24, learners, base, gain }))}%`).join(", "));
