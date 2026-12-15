// Several readings in one message.
//
// Every earlier run sent one reading per message. Consecutive readings of one index are not
// independent: a Quiet period tends to follow a Quiet one, and the index itself is the same all
// window long. A message that carries a window of readings of one index can name the index once
// and code each reading given the one before it. This run measures that three ways:
//
// 1. Exactly: the entropy of a reading's band and direction, alone and given the reading before.
// 2. Designed lossless codes on the test readings, in bits per reading, for windows of 1, 2, 4
//    and 8 readings and for each index's whole test stretch: the index once per window by Huffman,
//    then band and direction by a Huffman code, with or without the previous reading as context.
// 3. Evolved: two populations evolve a fixed b bit code for band and direction (the index is
//    sent once, outside these bits), with or without memory of the previous reading. The
//    receiver decodes with its own last answer as context, so a mistake can carry forward.
//
//   node compression/sequences.mjs           rewrite sequences.json, SEQUENCES.md and Sequences.lean
//   node compression/sequences.mjs --check   fail if a committed file differs from a fresh run

import { readFileSync, writeFileSync } from "node:fs";
import { BANDS, DIRECTIONS, generator, mean, round, sha256, snapshot, tickers } from "./readings.mjs";

const here = new URL("./", import.meta.url);
const WINDOWS = [1, 2, 4, 8, "whole"];
const BUDGETS = [2, 3, 4];
const SEEDS = [1, 2, 3];
const POPULATION = 48;
const PARTNERS = 4;
const GENERATIONS = 3000;
const VALUES = BANDS.length * DIRECTIONS.length; // band and direction as one symbol
const START = VALUES; // the context before the first reading of a window

// The same readings and split as readings.mjs, kept in order per index.
const train = [], test = [];
for (const index of snapshot.indices) {
  const rows = [];
  for (let i = 1; i < index.spark.length; i++) {
    const now = index.spark[i];
    if (!now.band) continue;
    rows.push(BANDS.indexOf(now.band) * DIRECTIONS.length + Math.sign(now.value - index.spark[i - 1].value) + 1);
  }
  if (!rows.length) continue;
  const cut = Math.ceil((rows.length * 2) / 3);
  const ticker = tickers.indexOf(index.ticker);
  train.push({ ticker, values: rows.slice(0, cut) });
  if (rows.length > cut) test.push({ ticker, values: rows.slice(cut) });
}
const trainSteps = train.reduce((n, s) => n + s.values.length, 0);
const testSteps = test.reduce((n, s) => n + s.values.length, 0);

// --- 1. exact entropies (train) -----------------------------------------------------------

function entropy(xs) {
  const c = new Map();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  let h = 0;
  for (const n of c.values()) h -= (n / xs.length) * Math.log2(n / xs.length);
  return h;
}
const flat = train.flatMap(s => s.values);
const pairs = train.flatMap(s => s.values.slice(1).map((v, i) => [s.values[i], v]));
const hIndex = entropy(train.flatMap(s => s.values.map(() => s.ticker)));
const hValue = entropy(flat);
const hGivenPrevious = entropy(pairs.map(([a, b]) => a * 64 + b)) - entropy(pairs.map(([a]) => a));

// --- 2. designed lossless codes ----------------------------------------------------------

function huffmanLengths(counts) {
  const len = counts.map(() => 0);
  if (counts.length === 1) return [1];
  let nodes = counts.map((c, i) => ({ c, first: i, leaves: [i] }));
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.c - b.c || a.first - b.first);
    const [a, b] = nodes.splice(0, 2);
    for (const i of [...a.leaves, ...b.leaves]) len[i]++;
    nodes.push({ c: a.c + b.c, first: Math.min(a.first, b.first), leaves: [...a.leaves, ...b.leaves] });
  }
  return len;
}
function canonical(lengths) {
  const order = lengths.map((_, i) => i).sort((a, b) => lengths[a] - lengths[b] || a - b);
  const words = lengths.map(() => "");
  let code = 0, prev = lengths[order[0]];
  for (const [n, i] of order.entries()) {
    if (n > 0) code = (code + 1) << (lengths[i] - prev);
    prev = lengths[i];
    words[i] = code.toString(2).padStart(lengths[i], "0");
  }
  return words;
}
// Train counts plus one, so every symbol has a word.
const indexCounts = tickers.map(() => 1);
for (const s of train) indexCounts[s.ticker] += s.values.length;
const indexCode = canonical(huffmanLengths(indexCounts));
const valueCounts = new Array(VALUES).fill(1);
for (const v of flat) valueCounts[v]++;
const valueCode = canonical(huffmanLengths(valueCounts));
// One code per context: the previous reading, or START at the head of a window.
const contextCounts = Array.from({ length: VALUES + 1 }, () => new Array(VALUES).fill(1));
for (const s of train) s.values.forEach((v, i) => contextCounts[i ? s.values[i - 1] : START][v]++);
const contextCode = contextCounts.map(c => canonical(huffmanLengths(c)));

// Cut each index's test stretch into windows of k readings (or keep it whole).
const windows = k => test.flatMap(s => {
  if (k === "whole") return [s];
  const out = [];
  for (let i = 0; i < s.values.length; i += k) out.push({ ticker: s.ticker, values: s.values.slice(i, i + k) });
  return out;
});
const bitsOf = (ws, context) => ws.reduce((n, w) =>
  n + indexCode[w.ticker].length + w.values.reduce((m, v, i) =>
    m + (context ? contextCode[i ? w.values[i - 1] : START][v] : valueCode[v]).length, 0), 0);
const designed = WINDOWS.map(k => {
  const ws = windows(k);
  return {
    window: k, messages: ws.length,
    bits_per_reading_no_context: round(bitsOf(ws, false) / testSteps),
    bits_per_reading_with_context: round(bitsOf(ws, true) / testSteps),
  };
});

// --- 3. evolved codes, with and without memory ------------------------------------------

const trainSeqs = train.map(s => s.values);
const testSeqs = test.map(s => s.values);
const freq = new Array(VALUES).fill(0);
for (const v of flat) freq[v]++;
const drawValue = next => { let x = next() * flat.length; for (let v = 0; v < VALUES; v++) if ((x -= freq[v]) < 0) return v; return VALUES - 1; };

// Steps decoded right when the receiver uses its own last answer as context.
function run(sender, receiver, seqs, memory) {
  let h = 0;
  for (const seq of seqs) {
    let mine = START, theirs = START;
    for (const v of seq) {
      const code = sender[memory ? mine : START][v];
      const got = receiver[memory ? theirs : START][code];
      if (got === v) h++;
      mine = v; theirs = got;
    }
  }
  return h;
}
// The most a b bit code can get on train steps: without memory the 2^b most frequent values,
// with memory the 2^b most frequent values after each context (contexts assumed right).
function ceiling(bits, memory) {
  const top = counts => [...counts].sort((a, b) => b - a).slice(0, 1 << bits).reduce((a, b) => a + b, 0);
  if (!memory) return top(freq);
  const ctx = Array.from({ length: VALUES + 1 }, () => new Array(VALUES).fill(0));
  for (const s of trainSeqs) s.forEach((v, i) => ctx[i ? s[i - 1] : START][v]++);
  return ctx.reduce((n, c) => n + top(c), 0);
}

function evolve(bits, memory, seed) {
  const next = generator(seed * 2654435761 + bits * 17 + (memory ? 1 : 0));
  const codes = 1 << bits;
  const contexts = memory ? VALUES + 1 : 1;
  const table = (rows, cols, fill) => Array.from({ length: VALUES + 1 }, (_, r) => Int32Array.from({ length: cols }, () => (r < rows || !memory ? fill() : 0)));
  const newSender = () => table(contexts, VALUES, () => Math.floor(next() * codes));
  const newReceiver = () => table(contexts, codes, () => drawValue(next));
  let senders = Array.from({ length: POPULATION }, newSender);
  let receivers = Array.from({ length: POPULATION }, newReceiver);
  const sScore = new Float64Array(POPULATION), rScore = new Float64Array(POPULATION), rSeen = new Int32Array(POPULATION);
  const rowOf = () => (memory ? Math.floor(next() * contexts) : START);
  const breed = (pop, score, mutate) => {
    const order = [...pop.keys()].sort((a, b) => score[b] - score[a] || a - b);
    const keep = order.slice(0, POPULATION / 2).map(i => pop[i]);
    const pick = () => keep[Math.min(Math.floor(next() * keep.length), Math.floor(next() * keep.length))];
    const out = [...keep];
    while (out.length < POPULATION) {
      const a = pick(), b = pick();
      const child = a.map((row, r) => Int32Array.from(row, (x, i) => (next() < 0.5 ? x : b[r][i])));
      mutate(child);
      out.push(child);
    }
    return out;
  };
  for (let g = 0; g < GENERATIONS; g++) {
    sScore.fill(0); rScore.fill(0); rSeen.fill(0);
    for (let i = 0; i < POPULATION; i++) for (let k = 0; k < PARTNERS; k++) {
      const j = Math.floor(next() * POPULATION);
      const h = run(senders[i], receivers[j], trainSeqs, memory);
      sScore[i] += h; rScore[j] += h; rSeen[j]++;
    }
    for (let j = 0; j < POPULATION; j++) rScore[j] = rSeen[j] ? rScore[j] / rSeen[j] : -1;
    senders = breed(senders, sScore, c => { c[rowOf()][drawValue(next)] = Math.floor(next() * codes); });
    receivers = breed(receivers, rScore, c => { c[rowOf()][Math.floor(next() * codes)] = drawValue(next); });
  }
  let best = -1, pair = [0, 0];
  for (let i = 0; i < POPULATION; i++) for (let j = 0; j < POPULATION; j++) {
    const h = run(senders[i], receivers[j], trainSeqs, memory);
    if (h > best) { best = h; pair = [i, j]; }
  }
  return { train: best, test: run(senders[pair[0]], receivers[pair[1]], testSeqs, memory) };
}

const evolved = BUDGETS.flatMap(bits => [false, true].map(memory => {
  const per = SEEDS.map(seed => evolve(bits, memory, seed));
  return {
    bits_per_reading: bits, memory,
    ceiling_train_success: round(ceiling(bits, memory) / trainSteps),
    train_success: round(mean(per.map(p => p.train)) / trainSteps),
    test_success: round(mean(per.map(p => p.test)) / testSteps),
    seeds: SEEDS.map((seed, i) => ({ seed, train_steps: per[i].train, test_steps: per[i].test })),
  };
}));

// --- outputs ------------------------------------------------------------------------------

const perReading = JSON.parse(readFileSync(new URL("compose.json", here), "utf8")).designed.find(d => d.name.startsWith("Huffman per part"));
const brotli = JSON.parse(readFileSync(new URL("results.json", here), "utf8")).baselines.find(b => b.name.includes("brotli"));
const whole = designed.find(d => d.window === "whole");
const results = {
  question: "How many bits per reading when one message carries several readings of one index?",
  snapshot: { sha256, as_of: snapshot.as_of },
  readings: { train: trainSteps, test: testSteps, indexes_with_test_readings: test.length },
  entropy_bits: {
    index: round(hIndex), band_and_direction: round(hValue), band_and_direction_given_previous: round(hGivenPrevious),
  },
  reference: { one_reading_per_message_huffman_per_part: perReading.bits, json_stream_brotli: brotli.bits },
  designed,
  setup: { population: POPULATION, partners: PARTNERS, generations: GENERATIONS, seeds: SEEDS, note: "evolved codes carry band and direction only; the index is sent once per window outside these bits" },
  evolved,
};

const pct = x => `${round(x * 100, 1)}%`;
const md = [
  "# Several readings in one message",
  "",
  "Written by `node compression/sequences.mjs` from `sequences.json`. Do not edit by hand.",
  "",
  `Entropy of train readings: index ${round(hIndex)} bits, band and direction ${round(hValue)} bits, band and direction given the reading before ${round(hGivenPrevious)} bits.`,
  "",
  `Designed lossless codes on the ${testSteps} test readings of ${test.length} indexes, in bits per reading. Each message names its index once by Huffman. One reading per message with a Huffman code per part takes ${perReading.bits} bits; brotli over the JSON stream ${brotli.bits}.`,
  "",
  "| readings per message | messages | band and direction alone | with the previous reading as context |",
  "|---|---:|---:|---:|",
  ...designed.map(d => `| ${d.window === "whole" ? "each index's whole test stretch" : d.window} | ${d.messages} | ${d.bits_per_reading_no_context} | ${d.bits_per_reading_with_context} |`),
  "",
  `Evolved codes for band and direction, ${GENERATIONS} generations, means of ${SEEDS.length} seeds. The receiver decodes with its own last answer as context.`,
  "",
  "| bits per reading | memory | best possible, train | evolved, train | evolved, test |",
  "|---:|---|---:|---:|---:|",
  ...evolved.map(e => `| ${e.bits_per_reading} | ${e.memory ? "previous reading" : "none"} | ${pct(e.ceiling_train_success)} | ${pct(e.train_success)} | ${pct(e.test_success)} |`),
  "",
  `Sequences.lean holds the context code and proves it prefix free in every context, and that the ${test.length} whole test stretches encode to exactly ${bitsOf(windows("whole"), true)} bits and decode back to themselves.`,
  "",
].join("\n");

const bits = w => `[${[...w].map(c => (c === "1" ? "true" : "false")).join(", ")}]`;
const code = words => `[${words.map((w, v) => `(${v}, ${bits(w)})`).join(", ")}]`;
const lean = `-- Written by node compression/sequences.mjs. Do not edit by hand.
-- A message carries a window of readings of one index: the index once, then each reading's band
-- and direction as one symbol (band * ${DIRECTIONS.length} + direction), coded given the reading before.
-- Context ${START} is the head of a window. Both sides know how many readings a window holds.
-- Lean checks every code is prefix free, and that the ${test.length} whole test stretches encode to
-- exactly ${bitsOf(windows("whole"), true)} bits and decode back to themselves.

namespace TypeshiSequences

abbrev Code := List (Nat × List Bool)

def indexCode : Code := ${code(indexCode)}
def contextCode : List Code := [${contextCode.map(code).join(", ")}]

def prefixOf : List Bool → List Bool → Bool
  | [], _ => true
  | _ :: _, [] => false
  | a :: as, b :: bs => a == b && prefixOf as bs

def prefixFree (c : Code) : Bool := c.all fun a => c.all fun b => a.1 == b.1 || !prefixOf a.2 b.2

def word (c : Code) (v : Nat) : List Bool := ((c.find? fun e => e.1 == v).map (·.2)).getD []
def read (c : Code) (bits : List Bool) : Option (Nat × List Bool) :=
  (c.find? fun e => prefixOf e.2 bits).map fun e => (e.1, bits.drop e.2.length)

def encodeValues : Nat → List Nat → List Bool
  | _, [] => []
  | ctx, v :: vs => word (contextCode.getD ctx []) v ++ encodeValues v vs

def encode (w : Nat × List Nat) : List Bool := word indexCode w.1 ++ encodeValues ${START} w.2

def decodeValues : Nat → Nat → List Bool → Option (List Nat × List Bool)
  | 0, _, bits => some ([], bits)
  | n + 1, ctx, bits => do
    let (v, rest) ← read (contextCode.getD ctx []) bits
    let (vs, rest) ← decodeValues n v rest
    pure (v :: vs, rest)

/-- Decode windows of the given lengths, one after another. -/
def decode : List Nat → List Bool → Option (List (Nat × List Nat))
  | [], [] => some []
  | [], _ => none
  | n :: ns, bits => do
    let (i, rest) ← read indexCode bits
    let (vs, rest) ← decodeValues n ${START} rest
    let more ← decode ns rest
    pure ((i, vs) :: more)

def windows : List (Nat × List Nat) := [${test.map(s => `(${s.ticker}, [${s.values.join(", ")}])`).join(", ")}]

def stream : List Bool := (windows.map encode).flatten

set_option maxRecDepth 100000 in
set_option maxHeartbeats 0 in
theorem sequenceChecks :
    prefixFree indexCode = true ∧ contextCode.length = ${VALUES + 1} ∧ (contextCode.all prefixFree) = true ∧
    stream.length = ${bitsOf(windows("whole"), true)} ∧
    decode (windows.map fun w => w.2.length) stream = some windows := by
  decide

end TypeshiSequences
`;

const outputs = { "sequences.json": JSON.stringify(results, null, 2) + "\n", "SEQUENCES.md": md, "Sequences.lean": lean };
const check = process.argv.includes("--check");
let stale = 0;
for (const [file, body] of Object.entries(outputs)) {
  const path = new URL(file, here);
  if (check) {
    let old = "";
    try { old = readFileSync(path, "utf8"); } catch {}
    if (old !== body) { console.error(`compression/${file} is stale. run: node compression/sequences.mjs`); stale++; }
  } else writeFileSync(path, body);
}
if (stale) process.exit(1);
console.log(check ? "sequences: every file matches a fresh run" : md);
