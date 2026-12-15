// One source for every Labs result: the homepage ledger, /results.md and llms.txt read this list.
// Each number is computed here from the committed data file named in `data`, never typed.
import neural from "../public/neural.json" with {type: "json"};
import memory from "../public/memory.json" with {type: "json"};
import migration from "../public/migration.json" with {type: "json"};
import rules from "../public/rules.json" with {type: "json"};
import audit from "../public/audit.json" with {type: "json"};
import first from "../public/transfer-first.json" with {type: "json"};
import inheritance from "../public/inheritance.json" with {type: "json"};
import quant from "../public/quant.json" with {type: "json"};
import {persists, noise, listed, ticker} from "./content/quant.ts";

export const lab = "https://labs.tickerz.com";
const pct = (x: number, total: number) => ((x * 100) / total).toFixed(1) + "%";
const format = (x: number) => x.toLocaleString("en-US");
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

type Trace = Record<string, number[]>;
const rows = inheritance as unknown as { domain: string; traces: Trace }[];
const checks = (key: string, domain?: string) =>
  mean(rows.filter((r) => !domain || r.domain === domain).map((r) => r.traces[key].length));
const early = rows.filter((r) => r.domain !== "Holdout");
const asked = (key: string) => mean(early.map((r) => r.traces[key].length));

const n = neural.totals, m = memory.totals;
const at = (percent: number, generation: number) =>
  migration.worlds.map(
    (w) => w.runs[migration.percentages.indexOf(percent)][migration.generations.indexOf(generation)],
  );
const half = at(50, 1000);
const metric = (name: string) =>
  pct(
    half.reduce((s, r) => s + r[migration.metrics.indexOf(name)], 0),
    half.length * migration.trialsPerSnapshot,
  );
const matched = rules.candidates.filter((c) => !c.differences).length;
const claim = first.claim;

// A figure draws the result against what it is compared with. bars: one row per method, the result first.
// ticks: k of n, one tick per version or series.
export type Figure = {kind: "bars"; max: number; unit: string; rows: [label: string, value: number][]} | {kind: "ticks"; hit: number; of: number};
const share = (x: number, total: number) => (x * 100) / total;
const metricShare = (name: string) =>
  share(half.reduce((s, r) => s + r[migration.metrics.indexOf(name)], 0), half.length * migration.trialsPerSnapshot);

export type Result = {
  id: string;
  name: string;
  question: string;
  method: string;
  value: string;
  unit: string;
  compare: string;
  means: string;
  data: string;
  page: string;
  figure: Figure;
};

export const results: Result[] = [
  {
    id: "inheritance",
    name: "Inheritance",
    question: "Does what one run learns make the next run cheaper?",
    method: `${format(rows.length)} decisions replayed on archived exchange rates and time zone rules. The next run starts its search from the last run's answer, or from scratch. Two small models answer with and without that history.`,
    value: checks("Previous").toFixed(2),
    unit: "checks per decision starting from the last answer",
    compare: `${checks("Binary").toFixed(2)} from scratch. SmolLM2 needed ${asked("Smol").toFixed(2)} without the last answer and ${asked("Smol + history").toFixed(2)} with it.`,
    means: "An AI that inherits a checked answer verifies the next one in fewer steps, and still checks it. The old answer is a starting point, not a verdict.",
    data: "/inheritance.json",
    figure: {kind: "bars", max: Math.max(checks("Binary"), asked("Smol")), unit: " checks", rows: [["From the last answer", checks("Previous")], ["From scratch", checks("Binary")], ["SmolLM2 with the last answer", asked("Smol + history")], ["SmolLM2 without it", asked("Smol")]]},
    page: "/inheritance",
  },
  {
    id: "neural",
    name: "Signals",
    question: "Can strangers learn each other's signals from a few examples?",
    method: `${format(neural.n)} pairs of small networks, seeds ${format(neural.start)} to ${format(neural.start + neural.n - 1)}. Swap partners, then give four examples chosen to tell signals apart, or random ones.`,
    value: pct(n.chosen4, n.total),
    unit: "of messages understood with four chosen examples",
    compare: `${pct(n.strangers, n.total)} with none, ${pct(n.random4, n.total)} with four random, ${pct(n.random8, n.total)} with eight random.`,
    means: "Which examples an AI shares matters more than how many. A language for agents should carry the cases that separate meanings.",
    data: "/neural.json",
    figure: {kind: "bars", max: 100, unit: "%", rows: [["Four chosen examples", share(n.chosen4, n.total)], ["Eight random", share(n.random8, n.total)], ["Four random", share(n.random4, n.total)], ["None", share(n.strangers, n.total)]]},
    page: "/#neural",
  },
  {
    id: "memory",
    name: "Memory",
    question: "Should a dictionary be kept or rebuilt after contact?",
    method: `${format(memory.n)} simulated worlds, scored 120 generations after first contact, with no dictionary, the original one, or one updated as the language drifts.`,
    value: pct(m.freshHits, m.total),
    unit: "of routes found with the updated dictionary",
    compare: `${pct(m.originalHits, m.total)} with the original, ${pct(m.direct, m.total)} with none.`,
    means: "A frozen translation decays as both sides keep changing. What one generation hands down has to be refreshed against current use.",
    data: "/memory.json",
    figure: {kind: "bars", max: 100, unit: "%", rows: [["Updated dictionary", share(m.freshHits, m.total)], ["Original dictionary", share(m.originalHits, m.total)], ["No dictionary", share(m.direct, m.total)]]},
    page: "/#research",
  },
  {
    id: "migration",
    name: "Migration",
    question: "What happens to an inherited translator when half the members switch groups?",
    method: `${format(migration.worlds.length)} worlds of ${migration.agentsPerGroup} agents per group. At generation 120, half of each group switches once. Scored at generation 1,000.`,
    value: metric("retrained"),
    unit: "of routes found by a translator that keeps learning",
    compare: `${metric("inherited")} by the frozen inherited one, ${metric("direct")} with no translator.`,
    means: "Inheritance without retraining falls below having nothing once the population changes. Inherited knowledge has to keep a way to update.",
    data: "/migration.json",
    figure: {kind: "bars", max: 100, unit: "%", rows: [["Keeps learning", metricShare("retrained")], ["No translator", metricShare("direct")], ["Frozen inherited", metricShare("inherited")]]},
    page: "/?mix=50&g=1000#research",
  },
  {
    id: "rules",
    name: "Rule replay",
    question: "Can a replay catch a bad rewrite that still compiles?",
    method: `${rules.candidates.length} versions of the typeshi rule for $${rules.ticker}, each reading a different column, replayed on ${rules.candidates[0].weeks} archived weeks.`,
    value: `${matched} of ${rules.candidates.length}`,
    unit: `versions matched the Tickerz record every week`,
    compare: `${format(audit.passed)} of ${format(audit.tests)} input checks passed.`,
    means: "Compiling is not enough. When an AI rewrites a rule, the archived records decide whether it may ship.",
    data: "/rules.json",
    figure: {kind: "ticks", hit: matched, of: rules.candidates.length},
    page: "/#typeshi",
  },
  {
    id: "quant",
    name: "Quant layer",
    question: "Can the Tickerz indexes be tested as trading signals yet?",
    method: `${format(quant.total.surprises)} surprises among ${format(quant.total.timely_first_prints)} first prints sealed on time, out of ${format(quant.total.rows)} periods on ${quant.indexes} indexes. ${quant.reversion_tests.length} indexes had enough to test: did the next first print move back toward normal more often than noise would? Shuffle calibrated, Bonferroni, in sample.`,
    value: `${persists.length} of ${quant.reversion_tests.length}`,
    unit: "indexes where a surprise persists beyond what noise would give",
    compare: `${listed(persists.map((t) => ticker(t.ticker)))} persist. ${listed(noise.map((t) => ticker(t.ticker)))} behave like noise.`,
    means: "The first print record is too young for a backtest. A paper record runs forward from December 16, 2026, under rules checked in typeshi, and only that will say whether a surprise is worth anything.",
    data: "/quant.json",
    figure: {kind: "ticks", hit: persists.length, of: quant.reversion_tests.length},
    page: "/quant",
  },
  {
    id: "transfer",
    name: "Forecast transfer",
    question: "Does a forecasting choice learned on some portals hold on one left out?",
    method: `Leave one data portal out. The rest vote on adding the same weekday. Score the vote on the missing portal's later counts, ${first.claim.n.toLocaleString("en-US")} days over ${claim.series} series.`,
    value: `${claim.transferWins} of ${claim.series}`,
    unit: "series had lower forecast loss with the vote",
    compare: `${claim.transferGain.toFixed(1)}% lower average loss.`,
    means: "A rule learned from other sources can carry to a new one, and the held out data says by how much before anyone relies on it.",
    data: "/transfer.json",
    figure: {kind: "ticks", hit: claim.transferWins, of: claim.series},
    page: "/#transfer",
  },
];
