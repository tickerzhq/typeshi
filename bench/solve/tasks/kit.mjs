// Seeded inputs. Every hidden input comes from here, so a regrade meets the same ones.
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const dice = (r) => {
  const int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = (xs) => xs[int(0, xs.length - 1)];
  const list = (a, b, f) => Array.from({ length: int(a, b) }, (_, i) => f(i));
  const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return { int, pick, list, shuffle, chance: (p) => r() < p };
};
export const div = (a, b) => Math.floor(a / b);
export const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
