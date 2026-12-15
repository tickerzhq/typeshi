// What the live research loop has learned, from GET /api/runs. history holds running totals for every
// round by how many of the three examples disagree with the old code; recent keeps the last rounds.
export const strategies = ["original", "fresh", "direct", "model"] as const;
export type Strategy = (typeof strategies)[number];
type Totals = Record<string, Partial<Record<Strategy, {n: number; hits: number}>>>;
type Round = {total: number; hits: Partial<Record<Strategy | "learned", number | null>>};
export const TRIPS = 38400; // trips per round, the same in every round (labs/README.md)

export function byConflicts(history: Totals) {
  return Object.keys(history).sort().map((conflicts) => {
    const row = history[conflicts];
    const rate = (s: Strategy) => {
      const t = row[s];
      return t && t.n ? (t.hits * 100) / (t.n * TRIPS) : null;
    };
    return {conflicts: Number(conflicts), rounds: row.fresh?.n ?? 0, rates: Object.fromEntries(strategies.map((s) => [s, rate(s)])) as Record<Strategy, number | null>};
  });
}

export function learner(recent: Round[]) {
  const total = recent.reduce((s, r) => s + r.total, 0);
  const best = (r: Round) => Math.max(...strategies.map((s) => r.hits[s] ?? 0));
  return {
    rounds: recent.length,
    learned: (recent.reduce((s, r) => s + (r.hits.learned ?? 0), 0) * 100) / total,
    hindsight: (recent.reduce((s, r) => s + best(r), 0) * 100) / total,
    matched: recent.filter((r) => (r.hits.learned ?? -1) === best(r)).length,
  };
}
