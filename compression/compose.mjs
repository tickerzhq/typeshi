// The price of a code that names the parts.
//
// run.mjs evolves holistic codes: one code per whole reading. They come close to the entropy
// floor but cannot say a reading they never saw. This run measures the alternative, a
// compositional code with one field per part (index, band, direction), three ways:
//
// 1. Exactly: the entropy of whole readings against the sum of the parts' entropies. The
//    difference is the most a perfect compositional code can lose to a perfect holistic one.
// 2. Designed lossless codes on the test readings: Huffman per part, Huffman over whole
//    readings with an escape to the parts for new ones, and the fixed 12 bit field code.
// 3. Evolved: two populations evolve one table per part under budgets of 8, 10 and 12 bits,
//    with the same reward, populations and generations as run.mjs. The bits are split between
//    the parts the way that gives the highest ceiling (see ceiling below).
//
//   node compression/compose.mjs           rewrite compose.json, COMPOSE.md and Compose.lean
//   node compression/compose.mjs --check   fail if a committed file differs from a fresh run

import { readFileSync, writeFileSync } from "node:fs";
import { BANDS, DIRECTIONS, entropy, generator, key, mean, round, sha256, snapshot, test, tickers, train } from "./readings.mjs";

const here = new URL("./", import.meta.url);
const BUDGETS = [8, 10, 12];
const SEEDS = [1, 2, 3];
const POPULATION = 48;
const PARTNERS = 4;
const GENERATIONS = 10000; // as in run.mjs, so the two kinds of code get the same search

const PARTS = [
  { name: "index", values: tickers, of: r => r.ticker },
  { name: "band", values: BANDS, of: r => r.band },
  { name: "direction", values: DIRECTIONS, of: r => r.direction },
];
const ids = r => PARTS.map(p => p.values.indexOf(p.of(r)));

// --- 1. exact entropies ---------------------------------------------------------------

const joint = entropy(train);
const parts = PARTS.map(p => entropy(train, p.of));
const sumParts = parts.reduce((a, b) => a + b, 0);

// --- 2. designed lossless codes -------------------------------------------------------

// Canonical Huffman code lengths for counts (all positive). Ties break by symbol order, so
// the code is fixed by the counts alone.
function huffmanLengths(counts) {
  let nodes = counts.map((c, i) => ({ c, first: i, leaves: [i] }));
  const len = counts.map(() => 0);
  if (nodes.length === 1) return [1];
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.c - b.c || a.first - b.first);
    const [a, b] = nodes.splice(0, 2);
    for (const i of [...a.leaves, ...b.leaves]) len[i]++;
    nodes.push({ c: a.c + b.c, first: Math.min(a.first, b.first), leaves: [...a.leaves, ...b.leaves] });
  }
  return len;
}
// Canonical codewords: shorter first, then symbol order.
function canonical(lengths) {
  const order = lengths.map((l, i) => i).sort((a, b) => lengths[a] - lengths[b] || a - b);
  const words = lengths.map(() => "");
  let code = 0, prev = lengths[order[0]];
  for (const [n, i] of order.entries()) {
    if (n > 0) code = (code + 1) << (lengths[i] - prev);
    prev = lengths[i];
    words[i] = code.toString(2).padStart(lengths[i], "0");
  }
  return words;
}
// Each part's code from its train counts plus one, so every value it can take has a word.
const partCodes = PARTS.map(p => {
  const counts = p.values.map(() => 1);
  for (const r of train) counts[p.values.indexOf(p.of(r))]++;
  return canonical(huffmanLengths(counts));
});
const partBits = r => ids(r).reduce((n, v, i) => n + partCodes[i][v].length, 0);

// Whole readings seen in training, plus one escape word that is followed by the part code.
const stateCounts = new Map();
for (const r of train) stateCounts.set(key(r), (stateCounts.get(key(r)) ?? 0) + 1);
const stateList = [...stateCounts.keys()].sort();
const wholeCodes = canonical(huffmanLengths([...stateList.map(k => stateCounts.get(k)), 1]));
const escape = wholeCodes[stateList.length];
const wholeBits = r => {
  const i = stateList.indexOf(key(r));
  return i >= 0 ? wholeCodes[i].length : escape.length + partBits(r);
};
const isNew = r => !stateCounts.has(key(r));
const novel = test.filter(isNew).length;

const designed = [
  { name: "Huffman over whole readings, escape to the parts for a new one", bits: round(mean(test.map(wholeBits))), test_success: 1, compositional: "only on escape" },
  { name: "Huffman per part (index, band, direction)", bits: round(mean(test.map(partBits))), test_success: 1, compositional: "yes" },
  { name: "Fixed field code", bits: PARTS.reduce((n, p) => n + Math.ceil(Math.log2(p.values.length)), 0), test_success: 1, compositional: "yes" },
];

// --- 3. evolved compositional codes ---------------------------------------------------

const trainIds = train.map(ids);
const testIds = test.map(ids);
// Unique train readings with counts, so a fitness pass is one step per distinct reading.
const uniq = new Map();
for (const t of trainIds) uniq.set(t.join(), (uniq.get(t.join()) ?? 0) + 1);
const states = [...uniq.entries()].map(([k, c]) => [...k.split(",").map(Number), c]);
const sizes = PARTS.map(p => p.values.length);
// Mutation draws a value of a part as often as the part takes it in training.
const partFreq = PARTS.map((p, i) => {
  const c = new Array(sizes[i]).fill(0);
  for (const t of trainIds) c[t[i]]++;
  return c;
});
function drawValue(part, next) {
  const c = partFreq[part];
  let x = next() * train.length;
  for (let v = 0; v < c.length; v++) if ((x -= c[v]) < 0) return v;
  return c.length - 1;
}

function hits(sender, receiver, rows) {
  let h = 0;
  for (const s of rows) {
    let ok = true;
    for (let p = 0; p < 3 && ok; p++) ok = receiver[p][sender[p][s[p]]] === s[p];
    if (ok) h += s[3] ?? 1;
  }
  return h;
}

function evolve(split, seed) {
  const next = generator(seed * 104729 + split[0] * 100 + split[1] * 10 + split[2]);
  const codes = split.map(b => 1 << b);
  const newSender = () => sizes.map((n, p) => Int32Array.from({ length: n }, () => Math.floor(next() * codes[p])));
  const newReceiver = () => codes.map((n, p) => Int32Array.from({ length: n }, () => drawValue(p, next)));
  let senders = Array.from({ length: POPULATION }, newSender);
  let receivers = Array.from({ length: POPULATION }, newReceiver);
  const sScore = new Float64Array(POPULATION), rScore = new Float64Array(POPULATION), rSeen = new Int32Array(POPULATION);

  const breed = (pop, score, mutate) => {
    const order = [...pop.keys()].sort((a, b) => score[b] - score[a] || a - b);
    const keep = order.slice(0, POPULATION / 2).map(i => pop[i]);
    const pick = () => keep[Math.min(Math.floor(next() * keep.length), Math.floor(next() * keep.length))];
    const out = [...keep];
    while (out.length < POPULATION) {
      const a = pick(), b = pick();
      const child = a.map((table, p) => Int32Array.from(table, (x, i) => (next() < 0.5 ? x : b[p][i])));
      mutate(child);
      out.push(child);
    }
    return out;
  };

  for (let g = 0; g < GENERATIONS; g++) {
    sScore.fill(0); rScore.fill(0); rSeen.fill(0);
    for (let i = 0; i < POPULATION; i++) for (let k = 0; k < PARTNERS; k++) {
      const j = Math.floor(next() * POPULATION);
      const h = hits(senders[i], receivers[j], states);
      sScore[i] += h; rScore[j] += h; rSeen[j]++;
    }
    for (let j = 0; j < POPULATION; j++) rScore[j] = rSeen[j] ? rScore[j] / rSeen[j] : -1;
    senders = breed(senders, sScore, c => {
      const p = Math.floor(next() * 3);
      c[p][drawValue(p, next)] = Math.floor(next() * codes[p]);
    });
    receivers = breed(receivers, rScore, c => {
      const p = Math.floor(next() * 3);
      c[p][Math.floor(next() * codes[p])] = drawValue(p, next);
    });
  }
  let best = -1, pair = [0, 0];
  for (let i = 0; i < POPULATION; i++) for (let j = 0; j < POPULATION; j++) {
    const h = hits(senders[i], receivers[j], states);
    if (h > best) { best = h; pair = [i, j]; }
  }
  const [s, r] = [senders[pair[0]], receivers[pair[1]]];
  const testHits = hits(s, r, testIds);
  const novelHits = hits(s, r, testIds.filter((t, n) => isNew(test[n])));
  return { trainHits: best, testHits, novelHits };
}

// The ceiling of a split: give each part's 2^bits codes to its most frequent values and count
// the train readings whose three parts all got a code. No evolved table of that split does
// better than its best assignment, and this one is a lower bound on that best, so it is used
// only to choose the split, which then evolves.
const byFreq = partFreq.map(c => c.map((n, v) => v).sort((a, b) => c[b] - c[a] || a - b));
function ceiling(split) {
  const ok = split.map((bits, p) => new Set(byFreq[p].slice(0, 1 << bits)));
  return trainIds.filter(t => t.every((v, p) => ok[p].has(v))).length;
}
function bestSplit(bits) {
  let best = null;
  for (let b = 0; b <= Math.ceil(Math.log2(BANDS.length)); b++)
    for (let d = 0; d <= Math.ceil(Math.log2(DIRECTIONS.length)); d++) {
      const t = bits - b - d;
      if (t < 0 || t > Math.ceil(Math.log2(tickers.length))) continue;
      const c = ceiling([t, b, d]);
      if (!best || c > best.ceiling) best = { split: [t, b, d], ceiling: c };
    }
  return best;
}

const holistic = JSON.parse(readFileSync(new URL("results.json", here), "utf8")).evolved;
const evolved = BUDGETS.map(bits => {
  const { split, ceiling: top } = bestSplit(bits);
  const per = SEEDS.map(seed => evolve(split, seed));
  const h = holistic.find(x => x.bits === bits);
  return {
    bits,
    split: { index: split[0], band: split[1], direction: split[2] },
    split_ceiling_train_success: round(top / train.length),
    train_success: round(mean(per.map(p => p.trainHits)) / train.length),
    test_success: round(mean(per.map(p => p.testHits)) / test.length),
    new_reading_success: round(mean(per.map(p => p.novelHits)) / novel),
    holistic_test_success: h ? h.mean_test_success : null,
    seeds: SEEDS.map((seed, i) => ({ seed, train_hits: per[i].trainHits, test_hits: per[i].testHits, new_reading_hits: per[i].novelHits })),
  };
});

// --- outputs --------------------------------------------------------------------------

const results = {
  question: "What does a code that names the parts of a reading cost in bits, and what does it buy on readings never seen?",
  snapshot: { sha256, as_of: snapshot.as_of },
  readings: { train: train.length, test: test.length, new_test_readings: novel },
  entropy_bits: {
    whole_readings: round(joint),
    parts: Object.fromEntries(PARTS.map((p, i) => [p.name, round(parts[i])])),
    sum_of_parts: round(sumParts),
    price_of_naming_the_parts: round(sumParts - joint),
  },
  designed,
  setup: { population: POPULATION, partners: PARTNERS, generations: GENERATIONS, seeds: SEEDS },
  evolved,
};

const pct = x => `${round(x * 100, 1)}%`;
const md = [
  "# The price of naming the parts",
  "",
  "Written by `node compression/compose.mjs` from `compose.json`. Do not edit by hand.",
  "",
  `Entropy of whole train readings: ${round(joint)} bits. Index ${round(parts[0])}, band ${round(parts[1])}, direction ${round(parts[2])}: ${round(sumParts)} bits together. A code that names each part separately pays at least ${round(sumParts - joint)} bits a message more than the best code for whole readings, because the parts are not independent.`,
  "",
  `${novel} of the ${test.length} test readings (${pct(novel / test.length)}) never occurred in training.`,
  "",
  "| designed lossless code | bits per test reading | test success |",
  "|---|---:|---:|",
  ...designed.map(d => `| ${d.name} | ${d.bits} | ${pct(d.test_success)} |`),
  "",
  "| budget | split (index, band, direction) | ceiling of the split, train | evolved by parts, train | evolved by parts, test | by parts, new readings | evolved holistic, test |",
  "|---:|---|---:|---:|---:|---:|---:|",
  ...evolved.map(e => `| ${e.bits} | ${e.split.index}, ${e.split.band}, ${e.split.direction} | ${pct(e.split_ceiling_train_success)} | ${pct(e.train_success)} | ${pct(e.test_success)} | ${pct(e.new_reading_success)} | ${e.holistic_test_success === null ? "not run" : pct(e.holistic_test_success)} |`),
  "",
  `Means of ${SEEDS.length} seeds, ${GENERATIONS} generations, the same search as the holistic code in results.json. The per part Huffman code is written out and checked in Compose.lean.`,
  "",
].join("\n");

// Lean: the per part Huffman code. Lean checks it is prefix free in every part, and that
// encoding every test reading and decoding the whole stream gives back the test readings
// exactly, in the stated number of bits.
const bitsList = w => `[${[...w].map(c => (c === "1" ? "true" : "false")).join(", ")}]`;
const table = codes => `[${codes.map((w, v) => `(${v}, ${bitsList(w)})`).join(", ")}]`;
const totalBits = test.reduce((n, r) => n + partBits(r), 0);
const lean = `-- Written by node compression/compose.mjs. Do not edit by hand.
-- A code that names the parts of a Tickerz reading: one Huffman code each for the index,
-- the band and the direction, from their train counts plus one. Numbers are positions in
-- the INDEXES, BANDS and DIRECTIONS lists of protocol.shi.
-- Lean checks that each part's code is prefix free, and that encoding the ${test.length} test readings
-- (${novel} of them never seen in training) and decoding the stream gives every reading back,
-- in exactly ${totalBits} bits, and that every one of the ${tickers.length * BANDS.length * DIRECTIONS.length} readings the parts can form, seen or
-- not, encodes and decodes back to itself: the code is lossless on its whole domain.

namespace TypeshiCompose

abbrev Code := List (Nat × List Bool)

def indexCode : Code := ${table(partCodes[0])}
def bandCode : Code := ${table(partCodes[1])}
def directionCode : Code := ${table(partCodes[2])}

def prefixOf : List Bool → List Bool → Bool
  | [], _ => true
  | _ :: _, [] => false
  | a :: as, b :: bs => a == b && prefixOf as bs

/-- No word is a prefix of another, so a stream decodes one way. -/
def prefixFree (c : Code) : Bool :=
  c.all fun a => c.all fun b => a.1 == b.1 || !prefixOf a.2 b.2

def word (c : Code) (v : Nat) : List Bool := ((c.find? fun e => e.1 == v).map (·.2)).getD []

def encode (r : Nat × Nat × Nat) : List Bool :=
  word indexCode r.1 ++ word bandCode r.2.1 ++ word directionCode r.2.2

def readPart (c : Code) (bits : List Bool) : Option (Nat × List Bool) :=
  (c.find? fun e => prefixOf e.2 bits).map fun e => (e.1, bits.drop e.2.length)

def decode : Nat → List Bool → Option (List (Nat × Nat × Nat))
  | _, [] => some []
  | 0, _ => none
  | fuel + 1, bits => do
    let (i, rest) ← readPart indexCode bits
    let (b, rest) ← readPart bandCode rest
    let (d, rest) ← readPart directionCode rest
    let more ← decode fuel rest
    pure ((i, b, d) :: more)

def testReadings : List (Nat × Nat × Nat) := [${testIds.map(t => `(${t[0]}, ${t[1]}, ${t[2]})`).join(", ")}]

def stream : List Bool := (testReadings.map encode).flatten

/-- Every reading the three parts can form: ${tickers.length} indexes, ${BANDS.length} bands, ${DIRECTIONS.length} directions. -/
def allReadings : List (Nat × Nat × Nat) :=
  (List.range ${tickers.length}).flatMap fun i => (List.range ${BANDS.length}).flatMap fun b => (List.range ${DIRECTIONS.length}).map fun d => (i, b, d)

set_option maxRecDepth 100000 in
set_option maxHeartbeats 0 in
theorem partCodeChecks :
    prefixFree indexCode = true ∧ prefixFree bandCode = true ∧ prefixFree directionCode = true ∧
    stream.length = ${totalBits} ∧
    decode ${test.length} stream = some testReadings ∧
    allReadings.length = ${tickers.length * BANDS.length * DIRECTIONS.length} ∧
    (allReadings.all fun r => decode 1 (encode r) == some [r]) = true := by
  decide

end TypeshiCompose
`;

const outputs = { "compose.json": JSON.stringify(results, null, 2) + "\n", "COMPOSE.md": md, "Compose.lean": lean };
const check = process.argv.includes("--check");
let stale = 0;
for (const [name, body] of Object.entries(outputs)) {
  const path = new URL(name, here);
  if (check) {
    let old = "";
    try { old = readFileSync(path, "utf8"); } catch {}
    if (old !== body) { console.error(`compression/${name} is stale. run: node compression/compose.mjs`); stale++; }
  } else writeFileSync(path, body);
}
if (stale) process.exit(1);
console.log(check ? "compose: every file matches a fresh run" : md);
