// The behaviours, as code nobody but the grader sees. A model only ever gets input and output lists.
export const steps = {
  inc: (l) => l.map((x) => x + 1), dbl: (l) => l.map((x) => x * 2), neg: (l) => l.map((x) => 0 - x),
  sq: (l) => l.map((x) => x * x), pos: (l) => l.filter((x) => x > 0), even: (l) => l.filter((x) => x % 2 === 0),
  sort: (l) => [...l].sort((a, b) => a - b), rev: (l) => [...l].reverse(),
  sum: (l) => [l.reduce((a, b) => a + b, 0)], len: (l) => [l.length], tail: (l) => l.slice(1),
};
// sq, rev, len and tail are never shown alone: a learner has to take a program apart to find them.
export const train = ["inc", "dbl", "neg", "pos", "even", "sort", "sum",
  "inc sq", "dbl inc", "sort rev", "rev neg", "pos len", "tail sum", "sort tail", "even sum"].map((s) => s.split(" "));
export const held = ["sq sum", "neg sort", "rev tail", "even len",
  "pos sq sum", "sort rev tail", "neg pos len", "dbl inc rev",
  "even dbl inc rev", "sq inc even sum", "neg sort tail sq", "tail pos inc sq sum"].map((s) => s.split(" "));
export const apply = (p, l) => p.reduce((v, s) => steps[s](v), l).map((x) => x + 0);
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function inputs(seed, n, min = 4) { const r = rng(seed); return Array.from({ length: n }, () => Array.from({ length: min + Math.floor(r() * 4) }, () => Math.floor(r() * 19) - 9)); }
export const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const table = (p, ins) => ins.map((i) => `${JSON.stringify(i)} -> ${JSON.stringify(apply(p, i))}`).join("\n");
