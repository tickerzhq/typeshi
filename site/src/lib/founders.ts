import type { Genome } from "./genesis";

export type Input = { seed: number; genome: Genome };
export const founders: (Input & { idea: string; origin: string })[] = [
  { seed: 10, genome: { law: 110, goal: 150, symbols: 2 }, origin: "Reference",
    idea: "Can two agents tell whether an odd number of cells will light up?" },
  { seed: 41873, genome: { law: 54, goal: 104, symbols: 2 }, origin: "Codex 01",
    idea: "Can one bit tell us when exactly two of the next three cells will light up?" },
  { seed: 41327, genome: { law: 150, goal: 36, symbols: 2 }, origin: "Codex 02",
    idea: "Can one bit predict when the middle cell will disagree with both neighbors?" },
];
export function replay({ genome: g, seed }: Input) {
  return "/genesis?law=" + g.law + "&goal=" + g.goal + "&symbols=" + g.symbols + "&seed=" + seed;
}
export function parseWorld(params: URLSearchParams): Input | null {
  const { genome: g } = founders[0];
  const read = (name: string, fallback: number) => {
    const value = params.get(name);
    return value === null ? fallback : /^\d{1,5}$/.test(value) ? Number(value) : -1;
  };
  const seed = read("seed", 1), law = read("law", g.law), goal = read("goal", g.goal), symbols = read("symbols", g.symbols);
  if (law < 0 || law > 255 || goal < 0 || goal > 255 || seed < 1 || seed > 65535 ||
    (symbols !== 1 && symbols !== 2 && symbols !== 4 && symbols !== 8)) return null;
  return { seed, genome: { law, goal, symbols } };
}
