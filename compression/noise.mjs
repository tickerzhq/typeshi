// What a noisy channel does to the codes in run.mjs and compose.mjs, and what it costs to survive it.
//
// The channel flips each bit of a message independently with probability e (a binary symmetric
// channel). For every code below, success on a test reading is computed exactly: the sum over
// every error pattern of its probability times whether the receiver still names the reading.
//
// 1. Designed, no protection: the 12 bit field code (7 bits index, 3 band, 2 direction).
// 2. Designed, protected: the same 12 bits as three 4 bit blocks, each sent as a Hamming(7,4)
//    word, 21 bits in all. Each block survives any one flip.
// 3. Evolved, 8 bits, two populations as in run.mjs, trained on a clean channel and on noisy
//    ones. Does evolution find redundancy by itself when the channel is noisy?
//
//   node compression/noise.mjs           rewrite noise.json, NOISE.md and Noise.lean
//   node compression/noise.mjs --check   fail if a committed file differs from a fresh run

import { readFileSync, writeFileSync } from "node:fs";
import { BANDS, DIRECTIONS, generator, key, mean, round, sha256, snapshot, test, tickers, train } from "./readings.mjs";

const here = new URL("./", import.meta.url);
const CHANNEL = [0, 0.01, 0.05, 0.1]; // flip probability per bit, where every code is scored
const TRAIN_NOISE = [0, 0.05, 0.1]; // flip probability the evolved populations live with
const BITS = 8;
const SEEDS = [1, 2, 3];
const POPULATION = 48;
const PARTNERS = 4;
const GENERATIONS = 10000;

const popcount = x => { let n = 0; for (; x; x &= x - 1) n++; return n; };
// Probability of one particular error pattern of weight w on n bits.
const pattern = (e, w, n) => e ** w * (1 - e) ** (n - w);

// --- the field code and Hamming(7,4) --------------------------------------------------------

const pack = r => tickers.indexOf(r.ticker) | (BANDS.indexOf(r.band) << 7) | (DIRECTIONS.indexOf(r.direction) << 10);
const valid = v => (v & 127) < tickers.length && ((v >> 7) & 7) < BANDS.length && ((v >> 10) & 3) < DIRECTIONS.length;

// Positions 1 to 7 hold p1 p2 d1 p3 d2 d3 d4; bit i of the word is position i + 1.
const bit = (w, pos) => (w >> (pos - 1)) & 1;
function hammingEncode(n) {
  const [d1, d2, d3, d4] = [n & 1, (n >> 1) & 1, (n >> 2) & 1, (n >> 3) & 1];
  const p1 = d1 ^ d2 ^ d4, p2 = d1 ^ d3 ^ d4, p3 = d2 ^ d3 ^ d4;
  return p1 | (p2 << 1) | (d1 << 2) | (p3 << 3) | (d2 << 4) | (d3 << 5) | (d4 << 6);
}
function hammingDecode(w) {
  const s = (bit(w, 1) ^ bit(w, 3) ^ bit(w, 5) ^ bit(w, 7))
    + 2 * (bit(w, 2) ^ bit(w, 3) ^ bit(w, 6) ^ bit(w, 7))
    + 4 * (bit(w, 4) ^ bit(w, 5) ^ bit(w, 6) ^ bit(w, 7));
  const c = s ? w ^ (1 << (s - 1)) : w;
  return bit(c, 3) | (bit(c, 5) << 1) | (bit(c, 6) << 2) | (bit(c, 7) << 3);
}
// For each 4 bit block, the probability it comes back right, by error weight class.
function blockSuccess(e) {
  let p = 0;
  for (let n = 0; n < 16; n++) for (let m = 0; m < 128; m++)
    if (hammingDecode(hammingEncode(n) ^ m) === n) p += pattern(e, popcount(m), 7);
  return p / 16;
}
function fieldSuccess(r, e) {
  const v = pack(r);
  let p = 0;
  for (let m = 0; m < 4096; m++) if (valid(v ^ m) && (v ^ m) === v) p += pattern(e, popcount(m), 12);
  return p;
}

// --- evolved codes on a noisy channel -------------------------------------------------------

const counts = new Map();
for (const r of train) counts.set(key(r), (counts.get(key(r)) ?? 0) + 1);
const states = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
const index = new Map(states.map(([k], i) => [k, i]));
const weight = Int32Array.from(states.map(([, c]) => c));
const K = states.length;
const cumulative = new Float64Array(K);
{ let t = 0; for (let i = 0; i < K; i++) cumulative[i] = t += weight[i]; }
function sampleState(next) {
  const x = next() * cumulative[K - 1];
  let lo = 0, hi = K - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cumulative[mid] > x) hi = mid; else lo = mid + 1; }
  return lo;
}

function evolve(noise, seed) {
  const next = generator(seed * 7919 + BITS + Math.round(noise * 1000) * 131);
  const codes = 1 << BITS;
  let senders = Array.from({ length: POPULATION }, () => Int32Array.from({ length: K }, () => Math.floor(next() * codes)));
  let receivers = Array.from({ length: POPULATION }, () => Int32Array.from({ length: codes }, () => sampleState(next)));
  const masks = new Int32Array(K);
  const sScore = new Float64Array(POPULATION), rScore = new Float64Array(POPULATION), rSeen = new Int32Array(POPULATION);
  // Every pair in a generation meets the same flips (common random numbers), so a better
  // code wins on its code, not on luckier noise.
  const hits = (s, r) => { let h = 0; for (let i = 0; i < K; i++) if (r[s[i] ^ masks[i]] === i) h += weight[i]; return h; };
  const breed = (pop, score, size, mutate) => {
    const order = [...pop.keys()].sort((a, b) => score[b] - score[a] || a - b);
    const keep = order.slice(0, POPULATION / 2).map(i => pop[i]);
    const pick = () => keep[Math.min(Math.floor(next() * keep.length), Math.floor(next() * keep.length))];
    const out = [...keep];
    while (out.length < POPULATION) {
      const a = pick(), b = pick();
      const child = Int32Array.from({ length: size }, (_, i) => (next() < 0.5 ? a[i] : b[i]));
      mutate(child);
      out.push(child);
    }
    return out;
  };
  for (let g = 0; g < GENERATIONS; g++) {
    for (let i = 0; i < K; i++) {
      let m = 0;
      for (let b = 0; b < BITS; b++) if (next() < noise) m |= 1 << b;
      masks[i] = m;
    }
    sScore.fill(0); rScore.fill(0); rSeen.fill(0);
    for (let i = 0; i < POPULATION; i++) for (let k = 0; k < PARTNERS; k++) {
      const j = Math.floor(next() * POPULATION);
      const h = hits(senders[i], receivers[j]);
      sScore[i] += h; rScore[j] += h; rSeen[j]++;
    }
    for (let j = 0; j < POPULATION; j++) rScore[j] = rSeen[j] ? rScore[j] / rSeen[j] : -1;
    senders = breed(senders, sScore, K, c => { c[sampleState(next)] = Math.floor(next() * codes); });
    receivers = breed(receivers, rScore, codes, c => { c[Math.floor(next() * codes)] = sampleState(next); });
  }
  // The pair with the best exact expected train success on the channel it lived on.
  const exact = (s, r, e, ids) => {
    let total = 0;
    for (const id of ids) {
      if (id < 0) continue;
      let p = 0;
      for (let m = 0; m < codes; m++) if (r[s[id] ^ m] === id) p += pattern(e, popcount(m), BITS);
      total += p;
    }
    return total;
  };
  const trainIds = [...weight].flatMap((w, i) => Array(w).fill(i));
  let best = -1, pair = [0, 0];
  for (let i = 0; i < POPULATION; i++) for (let j = 0; j < POPULATION; j++) {
    const h = exact(senders[i], receivers[j], noise, trainIds);
    if (h > best) { best = h; pair = [i, j]; }
  }
  const [s, r] = [senders[pair[0]], receivers[pair[1]]];
  const testIds = test.map(t => index.get(key(t)) ?? -1);
  return CHANNEL.map(e => exact(s, r, e, testIds) / test.length);
}

// Single flips of the unprotected code that land on another valid reading, over all 1,050 readings.
let silent = 0;
for (let i = 0; i < tickers.length; i++) for (let b = 0; b < BANDS.length; b++) for (let d = 0; d < DIRECTIONS.length; d++)
  for (let k = 0; k < 12; k++) if (valid((i | (b << 7) | (d << 10)) ^ (1 << k))) silent++;
const readingsCount = tickers.length * BANDS.length * DIRECTIONS.length;

// --- runs -----------------------------------------------------------------------------------

const block = CHANNEL.map(blockSuccess);
const rows = [
  { code: "Designed field code, no protection", bits: 12, success: CHANNEL.map(e => mean(test.map(r => fieldSuccess(r, e)))) },
  { code: "Designed field code in three Hamming(7,4) blocks", bits: 21, success: block.map(p => p ** 3) },
  ...TRAIN_NOISE.map(noise => {
    const per = SEEDS.map(seed => evolve(noise, seed));
    return {
      code: `Evolved, trained with ${noise * 100}% flips (mean of ${SEEDS.length} seeds)`,
      bits: BITS, trained_noise: noise,
      success: CHANNEL.map((_, c) => mean(per.map(p => p[c]))),
      seeds: SEEDS.map((seed, i) => ({ seed, success: per[i].map(x => round(x, 4)) })),
    };
  }),
].map(r => ({ ...r, success: r.success.map(x => round(x, 4)) }));

const results = {
  question: "When the channel flips bits, what do the codes lose, and what does protection cost?",
  snapshot: { sha256, as_of: snapshot.as_of },
  channel_flip_probability: CHANNEL,
  readings: { test: test.length },
  setup: { bits: BITS, population: POPULATION, partners: PARTNERS, generations: GENERATIONS, seeds: SEEDS, noise_during_training: TRAIN_NOISE },
  hamming_block_success: block.map(x => round(x, 6)),
  field_code_single_flips: { total: readingsCount * 12, land_on_another_valid_reading: silent },
  codes: rows,
};

const pct = x => `${round(x * 100, 1)}%`;
const md = [
  "# Codes on a noisy channel",
  "",
  "Written by `node compression/noise.mjs` from `noise.json`. Do not edit by hand.",
  "",
  `Each bit flips with probability e. Success is the exact expected share of the ${test.length} test readings named right.`,
  "",
  `| code | bits | ${CHANNEL.map(e => `e = ${e}`).join(" | ")} |`,
  `|---|---:|${CHANNEL.map(() => "---:").join("|")}|`,
  ...rows.map(r => `| ${r.code} | ${r.bits} | ${r.success.map(pct).join(" | ")} |`),
  "",
  `The unprotected field code fails on any flip: it succeeds with probability (1 - e)^12. A Hamming(7,4) block comes back right exactly when at most one of its seven bits flips, so the protected code succeeds with probability ((1 - e)^7 + 7e(1 - e)^6)^3. Noise.lean proves the Hamming fact for every block and error pattern. Of the ${readingsCount * 12} single flips of the unprotected code over all ${readingsCount} readings, ${silent} (${pct(silent / (readingsCount * 12))}) land on another valid reading, so the receiver is wrong without knowing it; the rest give a code it can reject. Evolved codes can be wrong without noise, so their e = 0 column is below 100%.`,
  "",
].join("\n");

// Lean: Hamming(7,4) as Nat arithmetic, the same functions as above.
const lean = `-- Written by node compression/noise.mjs. Do not edit by hand.
-- The field code for a Tickerz reading (7 bits index, 3 band, 2 direction) and its protection by
-- three Hamming(7,4) blocks. Lean checks, for every case, the facts noise.json's exact success
-- rates rest on: a Hamming block decodes right exactly when at most one of its 7 bits flipped,
-- and how many single flips of the unprotected field code turn one valid reading into another.

namespace TypeshiNoise

def bit (w pos : Nat) : Nat := (w >>> (pos - 1)) % 2

def encode (n : Nat) : Nat :=
  let d1 := n % 2; let d2 := (n >>> 1) % 2; let d3 := (n >>> 2) % 2; let d4 := (n >>> 3) % 2
  let p1 := (d1 + d2 + d4) % 2; let p2 := (d1 + d3 + d4) % 2; let p3 := (d2 + d3 + d4) % 2
  p1 + 2 * p2 + 4 * d1 + 8 * p3 + 16 * d2 + 32 * d3 + 64 * d4

def decode (w : Nat) : Nat :=
  let s := (bit w 1 + bit w 3 + bit w 5 + bit w 7) % 2
    + 2 * ((bit w 2 + bit w 3 + bit w 6 + bit w 7) % 2)
    + 4 * ((bit w 4 + bit w 5 + bit w 6 + bit w 7) % 2)
  let c := if s = 0 then w else w ^^^ (1 <<< (s - 1))
  bit c 3 + 2 * bit c 5 + 4 * bit c 6 + 8 * bit c 7

/-- How many of the 7 bits of a pattern are set. -/
def weight (m : Nat) : Nat := bit m 1 + bit m 2 + bit m 3 + bit m 4 + bit m 5 + bit m 6 + bit m 7

/-- The 16 codewords noise.mjs computes, so the JavaScript and this file use the same code. -/
def codewords : List Nat := [${Array.from({ length: 16 }, (_, n) => hammingEncode(n)).join(", ")}]

def indexes : Nat := ${tickers.length}
def valid (v : Nat) : Bool := decide (v % 128 < indexes) && decide ((v >>> 7) % 8 < ${BANDS.length}) && decide ((v >>> 10) % 4 < ${DIRECTIONS.length})
def readings : List Nat :=
  (List.range indexes).flatMap fun i => (List.range ${BANDS.length}).flatMap fun b => (List.range ${DIRECTIONS.length}).map fun d => i + 128 * b + 1024 * d

/-- Single flips of the unprotected field code that land on another valid reading: the receiver
    names the wrong reading and cannot tell. Every other single flip gives an invalid code. -/
def silentFlips : Nat :=
  (readings.map fun v => ((List.range 12).filter fun i => valid (v ^^^ (1 <<< i))).length).foldl (· + ·) 0

set_option maxRecDepth 100000 in
set_option maxHeartbeats 0 in
theorem noiseChecks :
    (List.range 16).map encode = codewords ∧
    ((List.range 16).all fun n => (List.range 128).all fun m => (decode (encode n ^^^ m) == n) == decide (weight m ≤ 1)) = true ∧
    readings.length = ${tickers.length * BANDS.length * DIRECTIONS.length} ∧
    (readings.all valid) = true ∧
    silentFlips = ${silent} := by
  decide

end TypeshiNoise
`;

const outputs = { "noise.json": JSON.stringify(results, null, 2) + "\n", "NOISE.md": md, "Noise.lean": lean };
const check = process.argv.includes("--check");
let stale = 0;
for (const [name, body] of Object.entries(outputs)) {
  const path = new URL(name, here);
  if (check) {
    let old = "";
    try { old = readFileSync(path, "utf8"); } catch {}
    if (old !== body) { console.error(`compression/${name} is stale. run: node compression/noise.mjs`); stale++; }
  } else writeFileSync(path, body);
}
if (stale) process.exit(1);
console.log(check ? "noise: every file matches a fresh run" : md);
