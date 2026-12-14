// Two populations evolve a shared code for Tickerz readings under a bit budget.
//
// A reading is (index, band, direction): which Tickerz index, the band its newest
// complete period fell in, and whether the value rose, fell or held against the period
// before. A sender sees one reading and sends a B bit message. A receiver sees only the
// message and must name the reading. Success is an exact match.
//
// Data: compression/data/indices-2026-12-14.json, the public GET https://tickerz.com/api/indices
// as read on 2026-12-14 (sha256 in results.json). For each index, the earlier two thirds
// of its banded periods train and the last third test, so a test reading can be a
// combination no sender ever saw.
//
//   node compression/run.mjs           regenerate results.json, RESULTS.md, protocol.shi, Protocol.lean
//   node compression/run.mjs --check   regenerate in memory and fail if a committed file differs
//
// Node 22, no dependencies. Every random choice comes from the seeded generator below.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const here = new URL("./", import.meta.url);
const SNAPSHOT = "data/indices-2026-12-14.json";
const BANDS = ["Quiet", "Normal", "Elevated", "High", "Rare"];
const DIRECTIONS = ["down", "flat", "up"];
const BUDGETS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const SEEDS = [1, 2, 3];
const POPULATION = 48;
const PARTNERS = 4;
const GENERATIONS = 10000;
const CHECKPOINT = 1000; // record the best pair's train hits this often
const TRANSLATE_BITS = 8; // the protocol written out as typeshi and checked in Lean

// --- data ---------------------------------------------------------------------------

const raw = readFileSync(new URL(SNAPSHOT, here));
const snapshot = JSON.parse(raw);
const tickers = snapshot.indices.map(x => x.ticker).sort();
const train = [];
const test = [];
for (const index of snapshot.indices) {
  const rows = [];
  for (let i = 1; i < index.spark.length; i++) {
    const now = index.spark[i];
    if (!now.band) continue;
    const step = Math.sign(now.value - index.spark[i - 1].value);
    rows.push({ ticker: index.ticker, band: now.band, direction: DIRECTIONS[step + 1] });
  }
  const cut = Math.ceil((rows.length * 2) / 3);
  train.push(...rows.slice(0, cut));
  test.push(...rows.slice(cut));
}
const key = r => `${r.ticker} ${r.band} ${r.direction}`;

// Train states, most frequent first; ties by name so the order is fixed.
const counts = new Map();
for (const r of train) counts.set(key(r), (counts.get(key(r)) ?? 0) + 1);
const states = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
const stateIndex = new Map(states.map(([k], i) => [k, i]));
const weight = Int32Array.from(states.map(([, c]) => c));
const K = states.length;
const testIds = test.map(r => stateIndex.get(key(r)) ?? -1);
const covered = testIds.filter(i => i >= 0).length;

// --- generator ----------------------------------------------------------------------

function generator(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

// Sample a train state in proportion to how often it occurs. Mutation knows the world's
// frequencies (both agents live in it) but never sees the other population's genome.
const cumulative = new Float64Array(K);
{
  let total = 0;
  for (let i = 0; i < K; i++) cumulative[i] = total += weight[i];
}
function sampleState(next) {
  const x = next() * cumulative[K - 1];
  let lo = 0, hi = K - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid] > x) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

// --- evolution ----------------------------------------------------------------------

// Hits on the train readings for one sender (state -> code) and receiver (code -> state).
function hits(sender, receiver) {
  let h = 0;
  for (let s = 0; s < K; s++) if (receiver[sender[s]] === s) h += weight[s];
  return h;
}

function evolve(bits, seed) {
  const next = generator(seed * 7919 + bits);
  const codes = 1 << bits;
  let senders = Array.from({ length: POPULATION }, () => Int32Array.from({ length: K }, () => Math.floor(next() * codes)));
  let receivers = Array.from({ length: POPULATION }, () => Int32Array.from({ length: codes }, () => sampleState(next)));
  const sScore = new Float64Array(POPULATION);
  const rScore = new Float64Array(POPULATION);
  const rSeen = new Int32Array(POPULATION);

  const breed = (pop, score, size, mutate) => {
    const order = [...pop.keys()].sort((a, b) => score[b] - score[a] || a - b);
    const keep = order.slice(0, POPULATION / 2).map(i => pop[i]);
    const pick = () => {
      const a = Math.floor(next() * keep.length), b = Math.floor(next() * keep.length);
      return keep[Math.min(a, b)]; // keep is sorted best first, so the lower rank wins
    };
    const children = [];
    while (keep.length + children.length < POPULATION) {
      const a = pick(), b = pick();
      const child = new Int32Array(size);
      for (let i = 0; i < size; i++) child[i] = next() < 0.5 ? a[i] : b[i];
      mutate(child);
      children.push(child);
    }
    return [...keep, ...children];
  };

  const curve = [];
  const bestHits = () => {
    let best = -1;
    for (const s of senders) for (const r of receivers) best = Math.max(best, hits(s, r));
    return best;
  };
  for (let g = 0; g < GENERATIONS; g++) {
    if (g % CHECKPOINT === 0) curve.push(bestHits());
    sScore.fill(0); rScore.fill(0); rSeen.fill(0);
    for (let i = 0; i < POPULATION; i++) {
      for (let p = 0; p < PARTNERS; p++) {
        const j = Math.floor(next() * POPULATION);
        const h = hits(senders[i], receivers[j]);
        sScore[i] += h; rScore[j] += h; rSeen[j]++;
      }
    }
    for (let j = 0; j < POPULATION; j++) rScore[j] = rSeen[j] ? rScore[j] / rSeen[j] : -1;
    senders = breed(senders, sScore, K, c => {
      const s = sampleState(next);
      c[s] = Math.floor(next() * codes);
    });
    receivers = breed(receivers, rScore, codes, c => {
      c[Math.floor(next() * codes)] = sampleState(next);
    });
  }

  // Score the final populations on every sender x receiver pair: the shared protocol, not one couple.
  let all = 0, best = -1, bestPair = [0, 0];
  for (let i = 0; i < POPULATION; i++) for (let j = 0; j < POPULATION; j++) {
    const h = hits(senders[i], receivers[j]);
    all += h;
    if (h > best) { best = h; bestPair = [i, j]; }
  }
  const sender = senders[bestPair[0]], receiver = receivers[bestPair[1]];
  let testHits = 0;
  for (const s of testIds) if (s >= 0 && receiver[sender[s]] === s) testHits++;
  return {
    trainHits: best,
    crossPairMean: all / (POPULATION * POPULATION),
    testHits,
    curve: [...curve, best],
    sender, receiver,
  };
}

// --- baselines ----------------------------------------------------------------------

const english = r => `${r.ticker} was ${r.band.toLowerCase()} this period and went ${r.direction === "flat" ? "nowhere" : r.direction}.`;
const json = r => JSON.stringify({ ticker: r.ticker, band: r.band, direction: r.direction });
const bitsOf = s => Buffer.byteLength(s, "utf8") * 8;
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const stream = f => Buffer.from(test.map(f).join("\n") + "\n", "utf8");
const brotli = buf => brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length * 8;
const log2 = Math.log2;
const fieldBits = Math.ceil(log2(tickers.length)) + Math.ceil(log2(BANDS.length)) + Math.ceil(log2(DIRECTIONS.length));
function entropy(rows) {
  const c = new Map();
  for (const r of rows) c.set(key(r), (c.get(key(r)) ?? 0) + 1);
  let h = 0;
  for (const n of c.values()) h -= (n / rows.length) * log2(n / rows.length);
  return h;
}
const round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
const baselines = [
  { name: "English sentence", bits: round(mean(test.map(english).map(bitsOf)), 1), test_success: 1, novel: true },
  { name: "JSON object", bits: round(mean(test.map(json).map(bitsOf)), 1), test_success: 1, novel: true },
  { name: "JSON stream, gzip -9, per message", bits: round(gzipSync(stream(json), { level: 9 }).length * 8 / test.length, 1), test_success: 1, novel: true },
  { name: "JSON stream, brotli 11, per message", bits: round(brotli(stream(json)) / test.length, 1), test_success: 1, novel: true },
  { name: "Designed field code (index, band, direction)", bits: fieldBits, test_success: 1, novel: true },
];
const floor = { train_entropy_bits: round(entropy(train)), test_entropy_bits: round(entropy(test)) };

// --- runs ---------------------------------------------------------------------------

const runs = [];
let translated;
for (const bits of BUDGETS) {
  const codes = 1 << bits;
  let optimal = 0;
  for (let s = 0; s < Math.min(codes, K); s++) optimal += weight[s];
  const per = SEEDS.map(seed => {
    const r = evolve(bits, seed);
    if (bits === TRANSLATE_BITS && seed === SEEDS[0]) translated = r;
    return { seed, train_hits: r.trainHits, cross_pair_mean_hits: round(r.crossPairMean, 1), test_hits: r.testHits, curve_train_hits: r.curve };
  });
  runs.push({
    bits, optimal_train_hits: optimal,
    mean_train_success: round(mean(per.map(p => p.train_hits)) / train.length),
    mean_test_success: round(mean(per.map(p => p.test_hits)) / test.length),
    seeds: per,
  });
}

// The translated protocol: every code the receiver uses for a state the sender actually sends.
const { sender, receiver } = translated;
const words = [];
for (let s = 0; s < K; s++) {
  const code = sender[s];
  if (receiver[code] === s) words.push({ code, state: s });
}
words.sort((a, b) => a.code - b.code);
const decoded = (code, s) => states[s][0].split(" ");
const tickerId = t => tickers.indexOf(t);

const results = {
  question: "How few bits per message do two evolved populations need to pass Tickerz readings, against English, JSON and compressed JSON?",
  snapshot: { path: `compression/${SNAPSHOT}`, sha256: createHash("sha256").update(raw).digest("hex"), as_of: snapshot.as_of },
  readings: { train: train.length, test: test.length, train_states: K, test_covered_by_train_states: covered, indexes: tickers.length },
  setup: { population: POPULATION, partners: PARTNERS, generations: GENERATIONS, curve: `best pair train hits at generation 0, every ${CHECKPOINT}, and the end`, seeds: SEEDS, selection: "top half kept, uniform crossover, one mutation per child" },
  floor,
  baselines,
  evolved: runs,
  translation: {
    bits: TRANSLATE_BITS, seed: SEEDS[0], words: words.length,
    train_hits: translated.trainHits, test_hits: translated.testHits,
  },
};

// --- outputs ------------------------------------------------------------------------

const pct = x => `${round(x * 100, 1)}%`;
const md = [
  "# Compression frontier: evolved codes for Tickerz readings",
  "",
  "Written by `node compression/run.mjs` from `results.json`. Do not edit by hand.",
  "",
  `${train.length} train and ${test.length} test readings from ${tickers.length} indexes in the ${snapshot.as_of.slice(0, 10)} snapshot. ${covered} of the ${test.length} test readings (${pct(covered / test.length)}) are a state seen in training; the rest are new combinations.`,
  "",
  "| channel | bits per message | test success | handles a new combination |",
  "|---|---:|---:|---|",
  ...baselines.map(b => `| ${b.name} | ${b.bits} | ${pct(b.test_success)} | yes |`),
  ...runs.map(r => `| Evolved, ${r.bits} bit budget (mean of ${SEEDS.length} seeds) | ${r.bits} | ${pct(r.mean_test_success)} | no |`),
  "",
  `Entropy of the train readings: ${floor.train_entropy_bits} bits. Of the test readings: ${floor.test_entropy_bits} bits. No lossless code for draws from these frequencies averages fewer bits.`,
  "",
  "| budget | best possible train success | evolved train success |",
  "|---:|---:|---:|",
  ...runs.map(r => `| ${r.bits} | ${pct(r.optimal_train_hits / train.length)} | ${pct(r.mean_train_success)} |`),
  "",
  `Best possible: a fixed length code of B bits can name at most 2^B states, so it succeeds at most on the 2^B most frequent train states. The ${TRANSLATE_BITS} bit protocol from seed ${SEEDS[0]} is written out as \`protocol.shi\` (${words.length} words) and checked in \`Protocol.lean\`.`,
  "",
].join("\n");

const shi = [
  `// Written by node compression/run.mjs. Do not edit by hand.`,
  `// The ${TRANSLATE_BITS} bit protocol two populations evolved for Tickerz readings (seed ${SEEDS[0]}),`,
  `// translated for people: each word is a code and the reading the receivers take it to mean.`,
  `// It covers ${translated.trainHits} of ${train.length} train readings and ${translated.testHits} of ${test.length} test readings.`,
  `// Index numbers are positions in INDEXES; bands and directions in BANDS and DIRECTIONS.`,
  "",
  `deadass BITS: u8 = ${TRANSLATE_BITS};`,
  `deadass INDEXES: [&str; ${tickers.length}] = [${tickers.map(t => `"${t}"`).join(", ")}];`,
  `deadass BANDS: [&str; ${BANDS.length}] = [${BANDS.map(t => `"${t}"`).join(", ")}];`,
  `deadass DIRECTIONS: [&str; ${DIRECTIONS.length}] = [${DIRECTIONS.map(t => `"${t}"`).join(", ")}];`,
  "",
  `// (code, index, band, direction)`,
  `deadass WORDS: [(u16, u8, u8, u8); ${words.length}] = [`,
  ...words.map(({ code, state }) => {
    const [t, b, d] = decoded(code, state);
    return `    (${code}, ${tickerId(t)}, ${BANDS.indexOf(b)}, ${DIRECTIONS.indexOf(d)}), // ${t} ${b} ${d}`;
  }),
  `];`,
  "",
  `// The reading a message names, or None for a code no sender uses.`,
  `few_understand fn decode(code: u16) -> Option<(u8, u8, u8)> {`,
  `    for w in WORDS.iter() {`,
  `        bull w.0 == code {`,
  `            return Some((w.1, w.2, w.3));`,
  `        }`,
  `    }`,
  `    None`,
  `}`,
  "",
].join("\n");

// Lean: every train state the sender encodes, its code, and its train count. The proofs
// are by evaluation, so the kernel recomputes each number from the table.
const leanStates = states.map(([k, c], s) => {
  const [t, b, d] = k.split(" ");
  return `(${tickerId(t)}, ${BANDS.indexOf(b)}, ${DIRECTIONS.indexOf(d)}, ${c}, ${sender[s]})`;
});
const leanWords = words.map(({ code, state }) => {
  const [t, b, d] = states[state][0].split(" ");
  return `(${code}, ${tickerId(t)}, ${BANDS.indexOf(b)}, ${DIRECTIONS.indexOf(d)})`;
});
const lean = `-- Written by node compression/run.mjs. Do not edit by hand.
-- The ${TRANSLATE_BITS} bit protocol two evolved populations use for Tickerz readings (seed ${SEEDS[0]}).
-- A reading is (index, band, direction) as numbers; protocol.shi names them.
-- senderTable: each train reading, how often it occurs in training, and the code the sender sends.
-- words: the receiver's dictionary, the same table as WORDS in protocol.shi.
-- Lean checks that the dictionary is a function of the code, that every code fits in ${TRANSLATE_BITS} bits,
-- and that decoding each sent code gives back the reading for exactly ${translated.trainHits} of ${train.length} train readings.
-- That ${translated.trainHits} cannot exceed the best possible ${runs.find(r => r.bits === TRANSLATE_BITS).optimal_train_hits} for ${TRANSLATE_BITS} bits is checked too.

namespace TypeshiCompression

abbrev Reading := Nat × Nat × Nat

def senderTable : List (Nat × Nat × Nat × Nat × Nat) := [${leanStates.join(", ")}]

def words : List (Nat × Nat × Nat × Nat) := [${leanWords.join(", ")}]

def decode (code : Nat) : Option Reading :=
  (words.find? fun w => w.1 == code).map fun w => (w.2.1, w.2.2.1, w.2.2.2)

/-- No code appears twice in the dictionary, so decode is well defined. -/
def codesDistinct : List (Nat × Nat × Nat × Nat) → Bool
  | [] => true
  | w :: rest => (rest.all fun v => v.1 != w.1) && codesDistinct rest

def hits : Nat :=
  (senderTable.filter fun e => decode e.2.2.2.2 == some (e.1, e.2.1, e.2.2.1)).foldl (fun n e => n + e.2.2.2.1) 0

/-- The most hits any ${TRANSLATE_BITS} bit code can score: the ${1 << TRANSLATE_BITS} largest train counts. senderTable is sorted by count. -/
def bestPossible : Nat := ((senderTable.take ${1 << TRANSLATE_BITS}).map fun e => e.2.2.2.1).foldl (· + ·) 0

def sortedByCount : List (Nat × Nat × Nat × Nat × Nat) → Bool
  | a :: b :: rest => decide (a.2.2.2.1 ≥ b.2.2.2.1) && sortedByCount (b :: rest)
  | _ => true

set_option maxRecDepth 20000 in
theorem protocolChecks :
    codesDistinct words = true ∧
    (words.all fun w => decide (w.1 < ${1 << TRANSLATE_BITS})) = true ∧
    (senderTable.all fun e => decide (e.2.2.2.2 < ${1 << TRANSLATE_BITS})) = true ∧
    sortedByCount senderTable = true ∧
    (senderTable.map fun e => e.2.2.2.1).foldl (· + ·) 0 = ${train.length} ∧
    hits = ${translated.trainHits} ∧
    bestPossible = ${runs.find(r => r.bits === TRANSLATE_BITS).optimal_train_hits} ∧
    hits ≤ bestPossible := by
  decide

end TypeshiCompression
`;

const outputs = {
  "results.json": JSON.stringify(results, null, 2) + "\n",
  "RESULTS.md": md,
  "protocol.shi": shi,
  "Protocol.lean": lean,
};
const check = process.argv.includes("--check");
let stale = 0;
for (const [name, body] of Object.entries(outputs)) {
  const path = new URL(name, here);
  if (check) {
    let old = "";
    try { old = readFileSync(path, "utf8"); } catch {}
    if (old !== body) { console.error(`compression/${name} is stale. run: node compression/run.mjs`); stale++; }
  } else writeFileSync(path, body);
}
if (stale) process.exit(1);
console.log(check ? "compression: every file matches a fresh run" : md);
