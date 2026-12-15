// Does Lamarckian learning on a noisy channel grow error correction by itself?
//
// converge.mjs showed that receivers who are told what a message meant, and pass what they learn
// to their children, close the gap to a lossless 12 bit code. noise.mjs showed that evolution
// alone does not find redundancy on a noisy channel. Here both meet: the channel flips each bit
// with probability 5% during the agents' whole life, in the messages they are scored on and in
// the lessons. A lesson about a corrupted message teaches a receiver to map the corrupted code
// back to the right reading, so codes near a word can come to mean the same thing: the start of
// an error correcting code, if there is room for it.
//
// Two budgets, both naming the parts: 12 bits (7 index, 3 band, 2 direction, almost no spare
// codes) and 16 bits (10, 4, 2, room for neighbors). Two arms each: evolution only and Lamarckian
// learning. Success is exact: for each part, the sum over every error pattern of its probability
// times whether the receiver names the right value; a reading needs all three parts right.
//
//   node compression/noisylearn.mjs           rewrite noisylearn.json, NOISYLEARN.md and NoisyLearn.lean
//   node compression/noisylearn.mjs --check   fail if a committed file differs from a fresh run

import { readFileSync, writeFileSync } from "node:fs";
import { BANDS, DIRECTIONS, generator, mean, round, sha256, snapshot, test, tickers, train } from "./readings.mjs";

const here = new URL("./", import.meta.url);
const NOISE = 0.05; // flip probability the agents live with
const CHANNEL = [0, 0.01, 0.05, 0.1]; // where every code is scored
const CONFIGS = [{ bits: 12, split: [7, 3, 2] }, { bits: 16, split: [10, 4, 2] }];
const ARMS = ["evolution", "lamarckian"];
const SEEDS = [1, 2, 3];
const POPULATION = 48;
const PARTNERS = 4;
const GENERATIONS = 10000;
const LESSONS = 4;
const SELECT_SAMPLES = 8; // noisy rounds per reading used to pick the final pair

const PARTS = [
  { name: "index", values: tickers, of: r => r.ticker },
  { name: "band", values: BANDS, of: r => r.band },
  { name: "direction", values: DIRECTIONS, of: r => r.direction },
];
const ids = r => PARTS.map(p => p.values.indexOf(p.of(r)));
const sizes = PARTS.map(p => p.values.length);
const trainIds = train.map(ids);
const testIds = test.map(ids);
const uniq = new Map();
for (const t of trainIds) uniq.set(t.join(), (uniq.get(t.join()) ?? 0) + 1);
const states = [...uniq.entries()].map(([k, c]) => [...k.split(",").map(Number), c]);
const seenValues = PARTS.map((_, p) => [...new Set(trainIds.map(t => t[p]))].sort((a, b) => a - b));
const domain = seenValues[0].flatMap(i => seenValues[1].flatMap(b => seenValues[2].map(d => [i, b, d])));
const partFreq = PARTS.map((_, p) => {
  const c = new Array(sizes[p]).fill(0);
  for (const t of trainIds) c[t[p]]++;
  return c;
});
function drawValue(p, next) {
  let x = next() * train.length;
  for (let v = 0; v < sizes[p]; v++) if ((x -= partFreq[p][v]) < 0) return v;
  return sizes[p] - 1;
}
const popcount = x => { let n = 0; for (; x; x &= x - 1) n++; return n; };
const pattern = (e, w, n) => e ** w * (1 - e) ** (n - w);
const flips = (bits, e, next) => { let m = 0; for (let b = 0; b < bits; b++) if (next() < e) m |= 1 << b; return m; };

function evolve({ split }, arm, seed) {
  const next = generator(seed * 15485863 + split[0] * 131 + (arm === "lamarckian" ? 7 : 0));
  const codes = split.map(b => 1 << b);
  const newSender = () => sizes.map((n, p) => Int32Array.from({ length: n }, () => Math.floor(next() * codes[p])));
  const newReceiver = () => codes.map((n, p) => Int32Array.from({ length: n }, () => drawValue(p, next)));
  let senders = Array.from({ length: POPULATION }, newSender);
  let receivers = Array.from({ length: POPULATION }, newReceiver);
  const masks = states.map(() => new Int32Array(3));
  const sScore = new Float64Array(POPULATION), rScore = new Float64Array(POPULATION), rSeen = new Int32Array(POPULATION);
  // Every pair in a generation meets the same flips, so a better code wins on its code.
  const hits = (s, r, ms) => {
    let h = 0;
    for (let i = 0; i < states.length; i++) {
      const st = states[i], m = ms[i];
      if (r[0][s[0][st[0]] ^ m[0]] === st[0] && r[1][s[1][st[1]] ^ m[1]] === st[1] && r[2][s[2][st[2]] ^ m[2]] === st[2]) h += st[3];
    }
    return h;
  };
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
    if (arm === "lamarckian") {
      receivers = receivers.map(r => {
        const t = r.map(x => Int32Array.from(x));
        for (let k = 0; k < LESSONS; k++) {
          const s = senders[Math.floor(next() * POPULATION)];
          const reading = trainIds[Math.floor(next() * trainIds.length)];
          for (let p = 0; p < 3; p++) t[p][s[p][reading[p]] ^ flips(split[p], NOISE, next)] = reading[p];
        }
        return t;
      });
    }
    for (const m of masks) for (let p = 0; p < 3; p++) m[p] = flips(split[p], NOISE, next);
    sScore.fill(0); rScore.fill(0); rSeen.fill(0);
    for (let i = 0; i < POPULATION; i++) for (let k = 0; k < PARTNERS; k++) {
      const j = Math.floor(next() * POPULATION);
      const h = hits(senders[i], receivers[j], masks);
      sScore[i] += h; rScore[j] += h; rSeen[j]++;
    }
    for (let j = 0; j < POPULATION; j++) rScore[j] = rSeen[j] ? rScore[j] / rSeen[j] : -1;
    senders = breed(senders, sScore, c => { const p = Math.floor(next() * 3); c[p][drawValue(p, next)] = Math.floor(next() * codes[p]); });
    receivers = breed(receivers, rScore, c => { const p = Math.floor(next() * 3); c[p][Math.floor(next() * codes[p])] = drawValue(p, next); });
  }
  // Pick the final pair on a fixed sample of noisy rounds, then score it exactly.
  const samples = Array.from({ length: SELECT_SAMPLES }, () => states.map(() => Int32Array.from({ length: 3 }, (_, p) => flips(split[p], NOISE, next))));
  let best = -1, pair = [0, 0];
  for (let i = 0; i < POPULATION; i++) for (let j = 0; j < POPULATION; j++) {
    let h = 0;
    for (const ms of samples) h += hits(senders[i], receivers[j], ms);
    if (h > best) { best = h; pair = [i, j]; }
  }
  return { sender: senders[pair[0]], receiver: receivers[pair[1]] };
}

// Exact probability that part p of value v comes back right, for every channel setting.
function partSuccess(split, sender, receiver, p, v, e) {
  let total = 0;
  for (let m = 0; m < 1 << split[p]; m++) if (receiver[p][sender[p][v] ^ m] === v) total += pattern(e, popcount(m), split[p]);
  return total;
}
function score(split, sender, receiver, rows, e) {
  const cache = PARTS.map(() => new Map());
  const part = (p, v) => {
    if (!cache[p].has(v)) cache[p].set(v, partSuccess(split, sender, receiver, p, v, e));
    return cache[p].get(v);
  };
  return mean(rows.map(r => part(0, r[0]) * part(1, r[1]) * part(2, r[2])));
}
// Readings in the domain that come back right with no flip, and (reading, flipped bit) pairs
// that still come back right with exactly one flip anywhere in the message.
function oneFlip(split, sender, receiver) {
  let clean = 0, corrected = 0;
  for (const r of domain) {
    const code = r.map((v, p) => sender[p][v]);
    if (r.every((v, p) => receiver[p][code[p]] === v)) clean++;
    for (let p = 0; p < 3; p++) for (let b = 0; b < split[p]; b++) {
      if (r.every((v, q) => receiver[q][q === p ? code[q] ^ (1 << b) : code[q]] === v)) corrected++;
    }
  }
  return { clean, corrected };
}

// --- runs -----------------------------------------------------------------------------------

const noise = JSON.parse(readFileSync(new URL("noise.json", here), "utf8"));
const runs = [];
for (const config of CONFIGS) for (const arm of ARMS) {
  const per = SEEDS.map(seed => {
    const { sender, receiver } = evolve(config, arm, seed);
    return {
      seed, sender, receiver,
      test: CHANNEL.map(e => score(config.split, sender, receiver, testIds, e)),
      domain: CHANNEL.map(e => score(config.split, sender, receiver, domain, e)),
      ...oneFlip(config.split, sender, receiver),
    };
  });
  runs.push({ ...config, arm, per });
}

const designed = noise.codes.slice(0, 2).map(c => ({ code: c.code, bits: c.bits, test_success: c.success }));
const rows = runs.map(r => ({
  bits: r.bits, split: { index: r.split[0], band: r.split[1], direction: r.split[2] }, arm: r.arm,
  test_success: CHANNEL.map((_, c) => round(mean(r.per.map(p => p.test[c])), 4)),
  domain_success: CHANNEL.map((_, c) => round(mean(r.per.map(p => p.domain[c])), 4)),
  single_flips_corrected: round(mean(r.per.map(p => p.corrected / (domain.length * r.bits))), 4),
  seeds: r.per.map(p => ({
    seed: p.seed, test_success: p.test.map(x => round(x, 4)), domain_success: p.domain.map(x => round(x, 4)),
    domain_clean: p.clean, single_flips_corrected: p.corrected,
  })),
}));

// The protocol Lean checks: the run with the most single flips corrected.
const all = runs.flatMap(r => r.per.map(p => ({ ...p, bits: r.bits, split: r.split, arm: r.arm })));
const chosen = all.reduce((a, b) => (b.corrected > a.corrected ? b : a));

const results = {
  question: "On a channel that flips 5% of bits, does Lamarckian learning grow an error correcting code by itself?",
  snapshot: { sha256, as_of: snapshot.as_of },
  channel_flip_probability: CHANNEL,
  noise_during_life: NOISE,
  readings: { test: test.length, domain: domain.length },
  setup: { population: POPULATION, partners: PARTNERS, generations: GENERATIONS, lessons_per_generation: LESSONS, seeds: SEEDS, final_pair_chosen_on: `${SELECT_SAMPLES} noisy rounds per train reading` },
  designed_from_noise_json: designed,
  evolved: rows,
  proved: { arm: chosen.arm, bits: chosen.bits, seed: chosen.seed, domain_clean: chosen.clean, single_flips_corrected: chosen.corrected, single_flips_total: domain.length * chosen.bits },
};

const pct = x => `${round(x * 100, 1)}%`;
const name = { evolution: "evolution only", lamarckian: "Lamarckian learning" };
const md = [
  "# Learning on a noisy channel",
  "",
  "Written by `node compression/noisylearn.mjs` from `noisylearn.json`. Do not edit by hand.",
  "",
  `The agents live on a channel that flips each bit with probability ${NOISE}, in the messages they are scored on and in their lessons. Exact expected success on the ${test.length} test readings, means of ${SEEDS.length} seeds, ${GENERATIONS} generations. Single flips corrected: of every reading in the ${domain.length} reading domain and every bit of its message, the share where one flip still decodes right.`,
  "",
  `| code | bits | ${CHANNEL.map(e => `e = ${e}`).join(" | ")} | single flips corrected |`,
  `|---|---:|${CHANNEL.map(() => "---:").join("|")}|---:|`,
  ...designed.map(d => `| ${d.code} | ${d.bits} | ${d.test_success.map(pct).join(" | ")} | ${d.bits === 21 ? "100%" : "0%"} |`),
  ...rows.map(r => `| Evolved by parts (${r.split.index}, ${r.split.band}, ${r.split.direction}), ${name[r.arm]} | ${r.bits} | ${r.test_success.map(pct).join(" | ")} | ${pct(r.single_flips_corrected)} |`),
  "",
  `NoisyLearn.lean holds the ${chosen.bits} bit protocol of the ${name[chosen.arm]} arm, seed ${chosen.seed}, and proves that ${chosen.clean} of the ${domain.length} domain readings come back with no flip and that ${chosen.corrected} of the ${domain.length * chosen.bits} single flips still decode right. The designed rows come from noise.json; Noise.lean proves the Hamming code corrects every single flip.`,
  "",
].join("\n");

const list = t => `[${[...t].join(", ")}]`;
const [bi, bb, bd] = chosen.split;
const lean = `-- Written by node compression/noisylearn.mjs. Do not edit by hand.
-- The ${chosen.bits} bit code by parts that ${name[chosen.arm]} produced on a channel flipping 5% of bits
-- (seed ${chosen.seed}): ${bi} bits index, ${bb} band, ${bd} direction. For each part the sender's table
-- (value to code) and the receiver's (code to value).
-- Lean checks how many of the ${domain.length} readings built from values seen in training come back with no
-- flip (${chosen.clean}), and for how many (reading, bit) pairs a single flip of that bit still gives the
-- reading back (${chosen.corrected} of ${domain.length * chosen.bits}).

namespace TypeshiNoisyLearn

def sendIndex : List Nat := ${list(chosen.sender[0])}
def sendBand : List Nat := ${list(chosen.sender[1])}
def sendDirection : List Nat := ${list(chosen.sender[2])}
def readIndex : List Nat := ${list(chosen.receiver[0])}
def readBand : List Nat := ${list(chosen.receiver[1])}
def readDirection : List Nat := ${list(chosen.receiver[2])}

def lookup (t : List Nat) (i : Nat) : Nat := t.getD i 0

/-- Send a reading, flip the bits in the three masks, read it back. -/
def through (r : Nat × Nat × Nat) (mi mb md : Nat) : Nat × Nat × Nat :=
  (lookup readIndex (lookup sendIndex r.1 ^^^ mi), lookup readBand (lookup sendBand r.2.1 ^^^ mb),
   lookup readDirection (lookup sendDirection r.2.2 ^^^ md))

/-- Every mask with exactly one bit set, as (index mask, band mask, direction mask). -/
def singleFlips : List (Nat × Nat × Nat) :=
  (List.range ${bi}).map (fun b => (1 <<< b, 0, 0)) ++ (List.range ${bb}).map (fun b => (0, 1 <<< b, 0)) ++
  (List.range ${bd}).map (fun b => (0, 0, 1 <<< b))

def seenIndexes : List Nat := ${list(seenValues[0])}
def domain : List (Nat × Nat × Nat) :=
  seenIndexes.flatMap fun i => (List.range ${BANDS.length}).flatMap fun b => (List.range ${DIRECTIONS.length}).map fun d => (i, b, d)

def clean : Nat := (domain.filter fun r => through r 0 0 0 == r).length
def corrected : Nat :=
  (domain.map fun r => (singleFlips.filter fun m => through r m.1 m.2.1 m.2.2 == r).length).foldl (· + ·) 0

set_option maxRecDepth 100000 in
set_option maxHeartbeats 0 in
theorem noisyLearnChecks :
    readIndex.length = ${1 << bi} ∧ readBand.length = ${1 << bb} ∧ readDirection.length = ${1 << bd} ∧
    (sendIndex.all fun c => decide (c < ${1 << bi})) = true ∧
    (sendBand.all fun c => decide (c < ${1 << bb})) = true ∧
    (sendDirection.all fun c => decide (c < ${1 << bd})) = true ∧
    singleFlips.length = ${chosen.bits} ∧ domain.length = ${domain.length} ∧
    clean = ${chosen.clean} ∧ corrected = ${chosen.corrected} := by
  decide

end TypeshiNoisyLearn
`;

const outputs = { "noisylearn.json": JSON.stringify(results, null, 2) + "\n", "NOISYLEARN.md": md, "NoisyLearn.lean": lean };
const check = process.argv.includes("--check");
let stale = 0;
for (const [file, body] of Object.entries(outputs)) {
  const path = new URL(file, here);
  if (check) {
    let old = "";
    try { old = readFileSync(path, "utf8"); } catch {}
    if (old !== body) { console.error(`compression/${file} is stale. run: node compression/noisylearn.mjs`); stale++; }
  } else writeFileSync(path, body);
}
if (stale) process.exit(1);
console.log(check ? "noisylearn: every file matches a fresh run" : md);
