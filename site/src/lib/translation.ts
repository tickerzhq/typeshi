import { examplePair, score, task, type Task } from "./contact.ts";

function permutations(digits: string): string[] {
  if (!digits) return [""];
  return [...digits].flatMap(d => permutations(digits.replace(d, "")).map(tail => d + tail));
}
const maps = permutations("0123");

// Fit only the demonstrated correspondences. Lexicographic ties give the
// identity when no examples are visible. No access to outcomes or the seed.
export function infer(examples: Task["examples"]) {
  const matches = (map: string) => examples.filter(([x, y]) => Number(map[x]) === y).length;
  return maps.reduce((best, candidate) => matches(candidate) > matches(best) ? candidate : best);
}

export function translationStudy() {
  const totals = [0, 1, 2, 3].map(() => ({ hits: 0, total: 0 }));
  const worlds = Array.from({ length: 128 }, (_, i) => {
    const { seed, examples } = task(i + 1);
    const rounds = totals.map((sum, n) => {
      const map = infer(examples.slice(0, n));
      const { route } = score(seed, map);
      sum.hits += route.hits;
      sum.total += route.total;
      return { map, hits: route.hits, total: route.total };
    });
    return { seed, ...examplePair(seed), examples, rounds };
  });
  const improved = worlds.filter(w => w.rounds[3].hits > w.rounds[0].hits).length;
  const worse = worlds.filter(w => w.rounds[3].hits < w.rounds[0].hits).length;
  return { totals, improved, worse, worlds };
}
export type Study = ReturnType<typeof translationStudy>;
