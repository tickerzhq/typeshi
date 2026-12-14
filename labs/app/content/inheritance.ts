import observations from "../../public/inheritance.json" with {type: "json"};
import type {Block} from "./blocks.ts";

export const title = "Checking the last answer";
export const question = "If a service only says yes or no, how many questions does it take to find the new limit?";
export const proof: Block[] = [
  {h2: "What the checks prove"},
  {p: "Each test accepts every integer from zero up to a single limit. We search from 0 to 255. Starting at a guess, we double the distance until we bracket the limit, then halve the remaining range. A jump can cost more than starting fresh. If the rule has gaps, adjacent checks cannot certify it."},
  {p: "Median search splits the likely answers near their middle weight. The trees minimize expected checks under assumed weights and a depth limit. Fixed weights favor small moves. Learned weights also count earlier moves. The same currencies repeat, so these are dependent observations."},
  {p: "Qwen2.5 0.5B Instruct and SmolLM2 360M Instruct saw the arithmetic and returned three digits. These are historical scenarios using ECB reference rates and IANA rules, with no trades or bookings. No larger models were tested."},
];
export const sources: [string, string][] = [
  ["Download checks", "/inheritance.json"],
  ["Code and Lean proof", "https://github.com/tickerzhq/typeshi/tree/main/labs/inheritance"],
  ["ECB", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"],
  ["Time zone releases", "https://pypi.org/project/tzdata/"],
  ["Forecast replay", "/virgil-replay.html"],
];

// The Markdown twin cannot replay a trace, so it states the mean checks per method for each group.
type Row = {domain: string; previous: number; answer: number; traces: Record<string, number[]>};
const rows = observations as unknown as Row[];
const names: Record<string, string> = {Previous: "Last answer", Fixed: "Fixed median", Learned: "Learned median", Binary: "Binary search"};
const groups: [string, string][] = [["Holdout", "Later rates"], ["Budget", "Early rates"], ["Meeting", "Time zones"]];
export const table: Block = {table: {
  label: "Mean checks per decision by method",
  head: ["Group", "Decisions", "Answers changed", "Method", "Mean checks"],
  rows: groups.flatMap(([domain, label]) => {
    const g = rows.filter((r) => r.domain === domain);
    return Object.keys(g[0].traces)
      .map((k) => [k, g.reduce((s, r) => s + r.traces[k].length, 0) / g.length] as const)
      .sort((a, b) => a[1] - b[1])
      .map(([k, mean]) => [label, String(g.length), String(g.filter((r) => r.previous !== r.answer).length), names[k] || k, mean.toFixed(2)]);
  }),
}};
