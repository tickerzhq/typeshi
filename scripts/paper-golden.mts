// Write the paper record's golden tables from tickerz's own rules: src/lib/paper/rules.ts run on
// engine/paper-rules.json, both read at the commit checked out in the path given (HEAD, not the
// working tree, and the script refuses a checkout with local changes to either).
//
//   node --experimental-strip-types scripts/paper-golden.mts ../tickerz
//
// Writes tests/fixtures/paper/ (the tables, a copy of paper-rules.json and source.json naming the
// commit) and lean/PaperTables.lean (the price, outcome and side tables and the named stop paths,
// checked in Lean). Then run scripts/lean-check.sh.
// examples/trenches/programs/paper_rules/tests/golden.rs runs the typeshi program on these tables;
// tests/paper.rs fails when the Lean file and the tables disagree.
//
// Every column comes from a rules.ts function except three, which rules.ts does not export:
// side.csv `enters` (engine/paper.py's entry test, whose line is checked below), price.csv `fair`
// (the fair line inside rules.ts priceMilli, checked below) and stop.csv `crosses` (the first step
// at which rules.ts fold reports stopped). source.json lists them.
// Simulated only: nothing here reads a venue's price or places an order.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const tickerz = resolve(process.argv[2] ?? "../tickerz");
const root = fileURLToPath(new URL("..", import.meta.url));
const git = (...args: string[]) => execFileSync("git", ["-C", tickerz, ...args], { encoding: "utf8" });
const files = ["src/lib/paper/rules.ts", "engine/paper-rules.json", "engine/paper.py"];
const dirty = git("status", "--porcelain", "--", ...files);
if (dirty) throw new Error(`tickerz has local changes to the paper rules; commit or stash them first:\n${dirty}`);
const commit = git("rev-parse", "HEAD").trim();
const [rulesTs, specText, paperPy] = files.map((f) => git("show", `HEAD:${f}`));
const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

// The two rules rules.ts does not export, tied to the lines that state them.
const fairLine = "const fair = Math.floor((2000 * share + other.length) / (2 * other.length));";
if (!rulesTs.includes(fairLine)) throw new Error(`rules.ts priceMilli no longer has: ${fairLine}`);
const entryLine = 'if z is None or abs(round(z * 1000)) < SPEC["z_milli"]:';
if (!paperPy.includes(entryLine)) throw new Error(`engine/paper.py no longer enters on: ${entryLine}`);

// rules.ts imports its JSON without an import attribute, which a bundler accepts and Node does not.
// Run the same file with only that line changed: the attribute added, the path made absolute (to a
// copy of the JSON at HEAD). Any other relative import would not resolve from the copy: refuse it.
const importLine = 'import spec from "../../../engine/paper-rules.json";';
if (!rulesTs.includes(importLine)) throw new Error(`rules.ts no longer has: ${importLine}`);
const others = rulesTs.replace(importLine, "").match(/from\s+["']\.{1,2}\//g);
if (others) throw new Error("rules.ts imports another local module; teach scripts/paper-golden.mts to load it");
const tmp = mkdtempSync(join(tmpdir(), "paper-golden-"));
let R;
try {
  writeFileSync(join(tmp, "paper-rules.json"), specText);
  const runnable = rulesTs.replace(
    importLine,
    `import spec from ${JSON.stringify(pathToFileURL(join(tmp, "paper-rules.json")).href)} with { type: "json" };`,
  );
  writeFileSync(join(tmp, "rules.ts"), runnable);
  R = await import(pathToFileURL(join(tmp, "rules.ts")).href);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
const PAPER = R.PAPER;

// Seeded like tickerz's own paper.test.ts, so a rerun at the same commit writes the same bytes.
const seeded = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2 ** 31;
  return seed / 2 ** 31;
};

// side: every sign of z around the entry threshold, both kinds.
const zs = [-1000000, -10000, -2001, -2000, -1999, -1000, -1, 0, 1, 1000, 1999, 2000, 2001, 10000, 1000000];
const side = ["kind,z_milli,enters,side"];
const sideRows: [boolean, number, number][] = [];
for (const kind of ["revert", "continue"]) for (const z of zs) {
  const s = R.sideFor(kind, z);
  side.push(`${kind},${z},${Math.abs(z) >= PAPER.z_milli},${s}`);
  sideRows.push([kind === "revert", z, s]);
}

// outcome and pnl: every sign of the change, both sides, the edge prices.
const outcome = ["side,change,price,outcome,pnl_milli"];
const outcomeRows: [number, number, number, string, number][] = [];
for (const s of [1, -1]) for (const c of [-1000000, -7, -1, 0, 1, 7, 1000000]) for (const p of [25, 500, 523, 952, 975]) {
  const o = R.outcomeOf(s, c);
  const pnl = R.pnlMilli(o, p);
  outcome.push(`${s},${c},${p},${o},${pnl}`);
  outcomeRows.push([s, c, p, o, pnl]);
}

// price: named edge cases, then seeded random baselines. A baseline is runs of value:count.
type Runs = [number, number][];
const expand = (runs: Runs) => runs.flatMap(([v, n]) => Array(n).fill(v));
const runsOf = (base: number[]) => {
  const out: Runs = [];
  for (const v of base) {
    if (out.length && out[out.length - 1][0] === v) out[out.length - 1][1]++;
    else out.push([v, 1]);
  }
  return out;
};
// The fair chance: rules.ts computes it inside priceMilli with fairLine (checked above) and does not export it.
const fairOf = (base: number[], value: number, s: number) => {
  const other = base.filter((b) => b !== value);
  if (!other.length) return null;
  const share = other.filter((b) => (s > 0 ? b > value : b < value)).length;
  return Math.floor((2000 * share + other.length) / (2 * other.length));
};
const cases: [string, Runs, number, number][] = [
  ["fair 0 up", [[5, 4]], 10, 1],
  ["fair 0 down", [[15, 4]], 10, -1],
  ["fair 1 held at the floor", [[9, 999], [11, 1]], 10, 1],
  ["fair 2 at the floor", [[9, 998], [11, 2]], 10, 1],
  ["fair 3 above the floor", [[9, 997], [11, 3]], 10, 1],
  ["fair 500", [[9, 1], [11, 1]], 10, 1],
  ["fair 952 priced at the cap", [[9, 6], [11, 119]], 10, 1],
  ["fair 952 down", [[9, 119], [11, 6]], 10, -1],
  ["fair 953 past the cap no stake", [[9, 47], [11, 953]], 10, 1],
  ["fair 1000 no stake", [[11, 5]], 10, 1],
  ["fair 1000 down no stake", [[9, 5]], 10, -1],
  ["half up 62.5 is 63", [[9, 15], [11, 1]], 10, 1],
  ["half up 187.5 is 188", [[9, 13], [11, 3]], 10, 1],
  ["half up 0.5 is 1", [[9, 1999], [11, 1]], 10, 1],
  ["below half 333.3 is 333", [[9, 2], [11, 1]], 10, 1],
  ["above half 666.7 is 667", [[9, 1], [11, 2]], 10, 1],
  ["ties are left out", [[8, 1], [10, 5], [12, 1]], 10, 1],
  ["ties are left out down", [[8, 1], [10, 5], [12, 3]], 10, -1],
  ["ties do not move 952 to the cap's far side", [[9, 6], [10, 500], [11, 119]], 10, 1],
  ["ties do not move 953 back under it", [[9, 47], [10, 500], [11, 953]], 10, 1],
  ["every value tied no stake", [[10, 7]], 10, 1],
  ["every value tied down no stake", [[10, 7]], 10, -1],
  ["no baseline no stake", [], 10, 1],
  ["negative values", [[-5, 1], [-3, 2], [-1, 1], [0, 1]], -3, -1],
  ["negative values up", [[-5, 1], [-3, 2], [-1, 1], [0, 1]], -3, 1],
];
const rnd = seeded(20261215);
for (let i = 0; i < 300; i++) {
  const base = Array.from({ length: 1 + Math.floor(rnd() * 40) }, () => Math.floor(rnd() * 20)).sort((a, b) => a - b);
  const value = Math.floor(rnd() * 24) - 2, s = rnd() < 0.5 ? 1 : -1;
  cases.push([`seeded ${i}`, runsOf(base), value, s]);
}
const price = ["case,base,value,side,fair,price"];
const priceRows: [Runs, number, number, number | null][] = [];
for (const [name, runs, value, s] of cases) {
  if (/[,"]/.test(name)) throw new Error(`a case name cannot hold a comma: ${name}`);
  const base = expand(runs);
  const p = R.priceMilli(base, value, s);
  const f = fairOf(base, value, s);
  price.push(`${name},${runs.map(([v, n]) => `${v}:${n}`).join(" ")},${value},${s},${f ?? "none"},${p ?? "none"}`);
  priceRows.push([runs, value, s, p]);
}

// stop: named paths whose stop lands mid-batch, at the limit exactly or one short, then seeded paths.
// A batch is one day's run; the stop is checked after every settlement, not once per batch.
const paths: [string, number[][]][] = [
  ["exactly the limit", [[-10000]]],
  ["one short of the limit", [[-9999], [0]]],
  ["crosses mid-batch stays stopped after a recovery", [[2000, -5000], [-4000, -1000, -1, 9000], [477]]],
  ["twenty losses at 523 the twentieth crosses", [Array(12).fill(-523), Array(8).fill(-523)]],
  ["from a peak of gains", [[975, 975], Array(11).fill(-975)]],
  ["measured from a new peak", [[-9000, 20000], [-9999, -1, 30000]]],
  ["voids move nothing", [[0, 0, 0]]],
];
const rp = seeded(20261216);
for (let i = 0; i < 60; i++) {
  const n = Math.floor(rp() * 60);
  const flat = Array.from({ length: n }, () => [477, -523, 0][Math.floor(rp() * 3)]);
  const batches: number[][] = [];
  for (let at = 0; at < flat.length; ) {
    const k = 1 + Math.floor(rp() * 6);
    batches.push(flat.slice(at, at + k));
    at += k;
  }
  paths.push([`seeded ${i}`, batches]);
}
const stop = ["path,batch,step,pnl_milli,cum,peak,max_drawdown,stopped,crosses"];
const stopRows: [string, number[], [number, number, boolean][]][] = [];
for (const [name, batches] of paths) {
  const flat = batches.flat();
  const want: [number, number, boolean][] = [];
  let was = false, k = 0;
  batches.forEach((b, bi) => b.forEach((pnl) => {
    k++;
    const f = R.fold(flat.slice(0, k));
    stop.push(`${name},${bi + 1},${k},${pnl},${f.cum},${f.peak},${f.maxDd},${f.stopped},${f.stopped && !was}`);
    want.push([f.cum, f.peak, f.stopped]);
    was = f.stopped;
  }));
  if (!name.startsWith("seeded")) stopRows.push([name, flat, want]); // Lean checks the named paths; golden.rs every one
}

// edge: break even at the price, across hit rates and prices.
const edge = ["hit,price,edge"];
for (const h of [0, 1, 476, 477, 478, 523, 999, 1000]) for (const p of [0, 25, 477, 523, 975, 1000]) {
  edge.push(`${h},${p},${R.edgeAt(h, p)}`);
}

const dir = join(root, "tests/fixtures/paper");
mkdirSync(dir, { recursive: true });
const csv = (name: string, lines: string[]) => writeFileSync(join(dir, name), lines.join("\n") + "\n");
csv("side.csv", side);
csv("outcome.csv", outcome);
csv("price.csv", price);
csv("stop.csv", stop);
csv("edge.csv", edge);
writeFileSync(join(dir, "paper-rules.json"), specText);
writeFileSync(join(dir, "source.json"), JSON.stringify({
  repository: "tickerzhq/tickerz",
  commit,
  rules: { path: "src/lib/paper/rules.ts", sha256: sha(rulesTs) },
  runner: { path: "engine/paper.py", sha256: sha(paperPy) },
  spec: { path: "engine/paper-rules.json", sha256: sha(specText), version: PAPER.version },
  derived: {
    "side.csv enters": "engine/paper.py entry test",
    "price.csv fair": "the fair line inside rules.ts priceMilli",
    "stop.csv crosses": "the first step at which rules.ts fold reports stopped",
  },
  written_by: "scripts/paper-golden.mts",
}, null, 2) + "\n");

// The Lean tables: one row per line, in the order of the CSVs, so tests/paper.rs can hold the two together.
const int = (n: number) => (n < 0 ? `(${n})` : `${n}`);
const runsLean = (runs: Runs) => `[${runs.map(([v, n]) => `(${int(v)}, ${n})`).join(", ")}]`;
const listLean = (xs: number[]) => `[${xs.map(int).join(", ")}]`;
const lean = `-- Written by scripts/paper-golden.mts from tests/fixtures/paper. Do not edit: rerun it.
-- tickerzhq/tickerz ${commit}
-- The Tickerz paper record's price, outcome, side and stop rules, stated as tickerz's
-- lean/Paper.lean states them, and checked here against every row of the price, outcome and side
-- tables and every named stop path that tickerz's src/lib/paper/rules.ts wrote (the seeded stop
-- paths run in Rust only: in Lean they take minutes). Amounts are thousandths of one unit stake.
-- A baseline is runs (value, count). Simulated only: no venue prices, no orders, no money.

namespace TypeshiPaper

def cost : Int := ${PAPER.cost_milli}
def floor : Int := ${PAPER.price_floor_milli}
def cap : Int := ${PAPER.price_cap_milli}
def limit : Int := ${PAPER.drawdown_limit_milli}

/-- The price from the fair chance in thousandths (Paper.priceOf). -/
def priceOf (fair : Int) : Int := min cap (max floor (fair + cost))

/-- A stake is taken only when its fair chance plus costs is within the cap (Paper.takes). -/
def takes (fair : Int) : Bool := decide (fair + cost ≤ cap)

/-- Baseline values that differ from the print: a tied next print is void, so ties do not count. -/
def other (base : List (Int × Nat)) (value : Int) : Nat :=
  (base.filter fun r => r.1 != value).foldl (fun n r => n + r.2) 0

/-- Baseline values on the bet's side of the print. -/
def share (base : List (Int × Nat)) (value side : Int) : Nat :=
  (base.filter fun r => if side > 0 then decide (r.1 > value) else decide (r.1 < value)).foldl (fun n r => n + r.2) 0

/-- The fair chance in thousandths, half up. None when no baseline value differs from the print. -/
def fair (base : List (Int × Nat)) (value side : Int) : Option Int :=
  let o : Int := other base value
  if o = 0 then none else some ((2000 * (share base value side : Int) + o) / (2 * o))

def price (base : List (Int × Nat)) (value side : Int) : Option Int :=
  match fair base value side with
  | none => none
  | some f => if takes f then some (priceOf f) else none

/-- No stake is ever sold below its fair chance plus costs. -/
theorem never_underpriced (f : Int) (h : takes f = true) : priceOf f ≥ f + cost := by
  simp only [takes, decide_eq_true_eq] at h
  simp only [priceOf, floor, cap, cost] at *; omega

/-- +1 bets higher, -1 lower. \`revert\` bets against the surprise (Paper.sideFor). -/
def sideFor (revert : Bool) (z : Int) : Int :=
  let up : Int := if z > 0 then 1 else -1
  if revert then -up else up

inductive Outcome where
  | win | loss | void
  deriving DecidableEq

def outcomeOf (side change : Int) : Outcome :=
  if change = 0 then .void
  else if (change > 0) = (side > 0) then .win else .loss

def pnl (p : Int) : Outcome → Int
  | .win => 1000 - p
  | .loss => -p
  | .void => 0

structure Book where
  cum : Int
  peak : Int
  stopped : Bool
  deriving DecidableEq

/-- One settlement (Paper.stepBook): the stop is checked after every one, and never lifts. -/
def stepBook (b : Book) (p : Int) : Book :=
  let cum := b.cum + p
  let peak := max b.peak cum
  { cum, peak, stopped := b.stopped || decide (peak - cum ≥ limit) }

/-- The book after each settlement, in order. -/
def books (b : Book) : List Int → List Book
  | [] => []
  | p :: ps => let n := stepBook b p; n :: books n ps

set_option maxHeartbeats 5000000 in
def priceRows : List (List (Int × Nat) × Int × Int × Option Int) := [
${priceRows.map(([r, v, s, p]) => `  (${runsLean(r)}, ${int(v)}, ${int(s)}, ${p === null ? "none" : `some ${p}`})`).join(",\n")}
]

set_option maxHeartbeats 5000000 in
def outcomeRows : List (Int × Int × Int × Outcome × Int) := [
${outcomeRows.map(([s, c, p, o, n]) => `  (${int(s)}, ${int(c)}, ${p}, .${o}, ${int(n)})`).join(",\n")}
]

set_option maxHeartbeats 5000000 in
def sideRows : List (Bool × Int × Int) := [
${sideRows.map(([r, z, s]) => `  (${r}, ${int(z)}, ${int(s)})`).join(",\n")}
]

set_option maxHeartbeats 5000000 in
def stopRows : List (List Int × List (Int × Int × Bool)) := [
${stopRows.map(([, ps, w]) => `  (${listLean(ps)}, [${w.map(([c, p, s]) => `(${int(c)}, ${int(p)}, ${s})`).join(", ")}])`).join(",\n")}
]

set_option maxRecDepth 20000 in
set_option maxHeartbeats 5000000 in
theorem price_table : priceRows.all (fun r => price r.1 r.2.1 r.2.2.1 == r.2.2.2) = true := by decide

set_option maxRecDepth 20000 in
set_option maxHeartbeats 5000000 in
theorem outcome_table :
    outcomeRows.all (fun r => outcomeOf r.1 r.2.1 == r.2.2.2.1 && pnl r.2.2.1 r.2.2.2.1 == r.2.2.2.2) = true := by
  decide

set_option maxRecDepth 20000 in
set_option maxHeartbeats 5000000 in
theorem side_table : sideRows.all (fun r => sideFor r.1 r.2.1 == r.2.2) = true := by decide

set_option maxRecDepth 20000 in
set_option maxHeartbeats 5000000 in
theorem stop_table :
    stopRows.all (fun r => books ⟨0, 0, false⟩ r.1 == r.2.map fun w => ⟨w.1, w.2.1, w.2.2⟩) = true := by
  decide

end TypeshiPaper

#print axioms TypeshiPaper.never_underpriced
#print axioms TypeshiPaper.price_table
#print axioms TypeshiPaper.outcome_table
#print axioms TypeshiPaper.side_table
#print axioms TypeshiPaper.stop_table
`;
writeFileSync(join(root, "lean/PaperTables.lean"), lean);
console.log(`wrote tests/fixtures/paper and lean/PaperTables.lean from tickerz ${commit}`);
