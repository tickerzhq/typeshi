// The quant layer: can the Tickerz indexes be tested as signals yet? Every number here is read from
// public/quant.json, the study's results.json as committed in tickerz (tests/quant.test.mjs pins its
// sha256, and checks the bytes against the pinned commit when a tickerz checkout sits beside typeshi). The paper record that runs forward from it is checked in typeshi.
import study from "../../public/quant.json" with {type: "json"};
import type {Block} from "./blocks.ts";

type Test = {ticker: string; hits: number; n: number; rate: number; ci95: number[]; null_rate: number; p: number; p_bonferroni: number};
const tests = study.reversion_tests as Test[];
const format = (x: number) => x.toLocaleString("en-US");
const pct = (x: number) => (x * 100).toFixed(1) + "%";
export const listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs.at(-1));
export const ticker = (t: string) => "$" + t;

/** A surprise persists where it moves back toward normal less often than noise would, after the correction. */
export const persists = tests.filter((t) => t.p_bonferroni < 0.05 && t.rate < t.null_rate);
export const noise = tests.filter((t) => t.p_bonferroni >= 0.05);
/** Every test is in one of the two groups, and both groups have an index, or the sentences below need new words. */
export const grouped = persists.length + noise.length === tests.length && persists.length > 0 && noise.length > 0;
/** p as the study prints it, never in exponent notation. */
const p = (x: number) => (x < 0.0001 ? "< 0.0001" : String(x));
const t = study.total;
const young = study.per_index.filter((r) => r.timely_first_prints === 0).length;
const deep = study.per_index.filter((r) => r.timely_first_prints >= 60).length;

export const title = "The quant layer";
export const question = "Can the Tickerz indexes be tested as trading signals yet?";
export const answer = `Not yet. Of ${format(t.rows)} periods on file, ${format(t.timely_first_prints)} were first published and sealed on time, so the point in time record is too young for a backtest. In sample, surprises in ${listed(persists.map((x) => ticker(x.ticker)))} persist, and ${listed(noise.map((x) => ticker(x.ticker)))} behave like noise. A paper record now runs forward from December 16, 2026, under rules written and checked in typeshi.`;

export const table: Block = {table: {
  label: "After a surprise, how often the next first print moved back toward normal",
  head: ["Index", "Moved back", "Noise would give", "p, corrected"],
  rows: tests.map((x) => [ticker(x.ticker), `${x.hits} of ${x.n}`, pct(x.null_rate), p(x.p_bonferroni)]),
}};
export const note = `p is shuffle calibrated, then Bonferroni corrected over the ${tests.length} tests. The data file has each rate's 95% interval and the uncorrected p.`;

export const proof: Block[] = [
  {h2: "What worked"},
  {p: `${listed(persists.map((x) => ticker(x.ticker)))} moved back toward normal far less often than noise would after a surprise (an abs(z) of 2 or more against the index's own normal, on the number as first published), and each passes a Bonferroni correction over the ${tests.length} tests. That is persistence: these counts drift and shift level rather than draw fresh each day. A forecast that says the next print equals the last already holds it, so it shows these indexes are not noise. It does not show that a surprise adds anything beyond the last print.`},
  {h2: "What did not"},
  {p: `${listed(noise.map((x) => ticker(x.ticker)))} behave like noise: after an extreme reading their next print moves back about as often as chance says it should. After any extreme reading a move back is likely even for independent noise, so the yardstick is each event's own chance under no information, not one half, and p comes from ${format(study.shuffles)} shuffles of each index's first prints.`},
  {p: `The record is too young. ${format(t.timely_first_prints)} of ${format(t.rows)} periods were sealed within one period plus 45 days, ${format(t.scored)} of those had a baseline of earlier sealed prints, and ${format(t.surprises)} were surprises. ${deep} of ${study.indexes} indexes have 60 or more on time prints and ${young} have none. Every result here is in sample: the question was chosen after the data was read.`},
  {h2: "What runs now"},
  {p: "Two hypotheses are registered before the data exists: after a $YESNO or $TRENCHES surprise the next first print moves back toward normal more often than noise would (H1), and after an $ICE surprise it moves further away (H2). Only surprises sealed on or after December 16, 2026 count. A third rule (X1) explores the other callable indexes and is not registered."},
  {p: "Each surprise opens one simulated stake at its no information price plus costs of 23 thousandths, settled on the next first print. A rule stops opening once it is 10 stakes below its own peak. Nothing is ordered, no venue price is read and no money moves."},
  {p: "The rules are written in typeshi, in paper_rules.shi: side, entry, price, outcome, profit and loss, and the stop. Every function is run on golden tables written by tickerz's own rules, and Lean checks the price, outcome and side tables."},
];

export const sources: [string, string][] = [
  ["Download the study's results", "/quant.json"],
  ["The live paper record", "https://tickerz.com/data/paper-record.json"],
  ["The study on Tickerz", "https://tickerz.com/research/surprises-persist"],
  ["The rules in typeshi", "https://github.com/tickerzhq/typeshi/blob/main/examples/trenches/programs/paper_rules/src/lib.shi"],
  ["How the rules are checked", "https://github.com/tickerzhq/typeshi/blob/main/docs/rules.md#the-paper-records-rules"],
];

/** The page and its Markdown twin read this one list. */
export const blocks: Block[] = [{p: question}, {p: answer}, table, {p: note}, ...proof, {links: sources}];
