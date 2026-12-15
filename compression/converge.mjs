// Why does the 12 bit code that names the parts stop near 95% when 100% is possible, and does
// learning during an agent's life close the gap?
//
// Same task, readings and split as compose.mjs at 12 bits: 7 bits for the index, 3 for the band,
// 2 for the direction. Three arms, same seeds, same 10,000 generations:
//
// 1. Evolution only, as in compose.mjs.
// 2. Darwinian learning: each generation a receiver hears a few messages and is told what each
//    meant, as a listener in a referential game learns after a miss. It updates a copy of its
//    tables and is scored on the copy, but its children inherit the tables it was born with.
//    Learning can only guide which genomes survive (the Baldwin effect).
// 3. Lamarckian learning: the same, but the children inherit what was learned.
//
// Senders never learn; only receivers get feedback, so the senders' code is still found by
// evolution alone.
//
//   node compression/converge.mjs           rewrite converge.json, CONVERGE.md and Converge.lean
//   node compression/converge.mjs --check   fail if a committed file differs from a fresh run

import { readFileSync, writeFileSync } from "node:fs";
import { BANDS, DIRECTIONS, generator, mean, round, sha256, snapshot, test, tickers, train } from "./readings.mjs";

const here = new URL("./", import.meta.url);
const SPLIT = [7, 3, 2];
const SEEDS = [1, 2, 3];
const POPULATION = 48;
const PARTNERS = 4;
const GENERATIONS = 10000;
const CHECKPOINT = 250;
const LESSONS = 4; // messages a receiver is told the meaning of, each generation
const ARMS = ["evolution", "darwinian", "lamarckian"];

const PARTS = [
  { name: "index", values: tickers, of: r => r.ticker },
  { name: "band", values: BANDS, of: r => r.band },
  { name: "direction", values: DIRECTIONS, of: r => r.direction },
];
const ids = r => PARTS.map(p => p.values.indexOf(p.of(r)));
const sizes = PARTS.map(p => p.values.length);
const codes = SPLIT.map(b => 1 << b);
const trainIds = train.map(ids);
const testIds = test.map(ids);
const seenKey = new Set(trainIds.map(t => t.join()));
const novelIds = testIds.filter(t => !seenKey.has(t.join()));
const uniq = new Map();
for (const t of trainIds) uniq.set(t.join(), (uniq.get(t.join()) ?? 0) + 1);
const states = [...uniq.entries()].map(([k, c]) => [...k.split(",").map(Number), c]);
// Values seen in training, per part. Only readings built from these can be learned at all.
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
const drawReading = next => trainIds[Math.floor(next() * trainIds.length)];

function hits(sender, receiver, rows) {
  let h = 0;
  for (const s of rows) {
    let ok = true;
    for (let p = 0; p < 3 && ok; p++) ok = receiver[p][sender[p][s[p]]] === s[p];
    if (ok) h += s[3] ?? 1;
  }
  return h;
}
const copy = tables => tables.map(t => Int32Array.from(t));

function evolve(arm, seed) {
  const next = generator(seed * 104729 + 7321);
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
  const bestPair = (S, R) => {
    let best = -1, pair = [0, 0];
    for (let i = 0; i < S.length; i++) for (let j = 0; j < R.length; j++) {
      const h = hits(S[i], R[j], states);
      if (h > best) { best = h; pair = [i, j]; }
    }
    return { best, pair };
  };
  let firstFull = null;
  const curve = [];
  for (let g = 0; g < GENERATIONS; g++) {
    // Lessons: a receiver hears a random sender name a reading and is told the reading.
    let lived = receivers;
    if (arm !== "evolution") {
      lived = receivers.map(r => {
        const t = copy(r);
        for (let k = 0; k < LESSONS; k++) {
          const s = senders[Math.floor(next() * POPULATION)];
          const reading = drawReading(next);
          for (let p = 0; p < 3; p++) t[p][s[p][reading[p]]] = reading[p];
        }
        return t;
      });
      if (arm === "lamarckian") receivers = lived;
    }
    if (g % CHECKPOINT === 0) {
      const { best } = bestPair(senders, lived);
      curve.push(best);
      if (firstFull === null && best === train.length) firstFull = g;
    }
    sScore.fill(0); rScore.fill(0); rSeen.fill(0);
    for (let i = 0; i < POPULATION; i++) for (let k = 0; k < PARTNERS; k++) {
      const j = Math.floor(next() * POPULATION);
      const h = hits(senders[i], lived[j], states);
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
  // Final protocol: the best pair of the last generation, receivers as born (what is inherited).
  const { best, pair } = bestPair(senders, receivers);
  const [s, r] = [senders[pair[0]], receivers[pair[1]]];
  if (firstFull === null && best === train.length) firstFull = GENERATIONS;
  return {
    trainHits: best, testHits: hits(s, r, testIds), novelHits: hits(s, r, novelIds),
    domainHits: hits(s, r, domain), firstFull, curve, sender: s, receiver: r,
  };
}

// --- runs -----------------------------------------------------------------------------------

const runs = {};
for (const arm of ARMS) runs[arm] = SEEDS.map(seed => ({ seed, ...evolve(arm, seed) }));

const summary = ARMS.map(arm => {
  const per = runs[arm];
  return {
    arm,
    train_success: round(mean(per.map(p => p.trainHits)) / train.length),
    test_success: round(mean(per.map(p => p.testHits)) / test.length),
    new_reading_success: round(mean(per.map(p => p.novelHits)) / novelIds.length),
    domain_success: round(mean(per.map(p => p.domainHits)) / domain.length),
    seeds_reaching_every_train_reading: per.filter(p => p.firstFull !== null).length,
    seeds: per.map(p => ({
      seed: p.seed, train_hits: p.trainHits, test_hits: p.testHits, new_reading_hits: p.novelHits,
      domain_hits: p.domainHits, first_generation_with_every_train_reading: p.firstFull, curve_train_hits: p.curve,
    })),
  };
});

// The protocol written to Lean: the first seed, among the arms in order of their final
// domain success, whose final pair gets every reading of the domain through. If none does,
// the best one, and Lean states exactly how many readings it gets through.
const candidates = ARMS.flatMap(arm => runs[arm].map(r => ({ arm, ...r })));
const chosen = candidates.reduce((a, b) => (b.domainHits > a.domainHits ? b : a));

const results = {
  question: "Does learning during an agent's life close the gap between the evolved 12 bit code by parts and the 100% it allows?",
  snapshot: { sha256, as_of: snapshot.as_of },
  split: { index: SPLIT[0], band: SPLIT[1], direction: SPLIT[2] },
  readings: { train: train.length, test: test.length, new_test_readings: novelIds.length, domain: domain.length },
  domain_note: `Every reading built from values seen in training: ${seenValues[0].length} indexes, ${seenValues[1].length} bands, ${seenValues[2].length} directions. ${tickers.length - seenValues[0].length} indexes have no banded readings at all.`,
  setup: { population: POPULATION, partners: PARTNERS, generations: GENERATIONS, lessons_per_generation: LESSONS, seeds: SEEDS, curve: `best pair train hits every ${CHECKPOINT} generations` },
  arms: summary,
  proved: { arm: chosen.arm, seed: chosen.seed, domain_hits: chosen.domainHits },
};

const pct = x => `${round(x * 100, 1)}%`;
const label = { evolution: "Evolution only", darwinian: "Darwinian learning", lamarckian: "Lamarckian learning" };
const md = [
  "# Closing the gap at 12 bits",
  "",
  "Written by `node compression/converge.mjs` from `converge.json`. Do not edit by hand.",
  "",
  `The code names the parts: ${SPLIT[0]} bits index, ${SPLIT[1]} band, ${SPLIT[2]} direction, so 100% is possible. Means of ${SEEDS.length} seeds, ${GENERATIONS} generations. Learning arms tell each receiver the meaning of ${LESSONS} messages a generation. The domain is the ${domain.length} readings built from values seen in training.`,
  "",
  "| arm | train | test | new readings | domain | seeds reaching every train reading | first generation (each seed) |",
  "|---|---:|---:|---:|---:|---:|---|",
  ...summary.map(s => `| ${label[s.arm]} | ${pct(s.train_success)} | ${pct(s.test_success)} | ${pct(s.new_reading_success)} | ${pct(s.domain_success)} | ${s.seeds_reaching_every_train_reading} of ${SEEDS.length} | ${s.seeds.map(x => x.first_generation_with_every_train_reading ?? "never").join(", ")} |`),
  "",
  `Converge.lean holds the final protocol of the ${label[chosen.arm].toLowerCase()} arm, seed ${chosen.seed}, and proves it gets ${chosen.domainHits} of the ${domain.length} domain readings through: it encodes each part, decodes the message, and compares. converge.shi is the same protocol in typeshi.`,
  "",
].join("\n");

const table = t => `[${[...t].join(", ")}]`;
const lean = `-- Written by node compression/converge.mjs. Do not edit by hand.
-- The 12 bit code by parts that ${label[chosen.arm].toLowerCase()} produced (seed ${chosen.seed}): for each part the
-- sender's table (value to code) and the receiver's (code to value). A message is the three codes.
-- Lean checks, reading by reading, how many of the ${domain.length} readings built from values seen in
-- training come back exactly: ${chosen.domainHits}.

namespace TypeshiConverge

def sendIndex : List Nat := ${table(chosen.sender[0])}
def sendBand : List Nat := ${table(chosen.sender[1])}
def sendDirection : List Nat := ${table(chosen.sender[2])}
def readIndex : List Nat := ${table(chosen.receiver[0])}
def readBand : List Nat := ${table(chosen.receiver[1])}
def readDirection : List Nat := ${table(chosen.receiver[2])}

def lookup (t : List Nat) (i : Nat) : Nat := t.getD i 0

def roundTrip (r : Nat × Nat × Nat) : Nat × Nat × Nat :=
  (lookup readIndex (lookup sendIndex r.1), lookup readBand (lookup sendBand r.2.1), lookup readDirection (lookup sendDirection r.2.2))

def seenIndexes : List Nat := ${table(seenValues[0])}
def domain : List (Nat × Nat × Nat) :=
  seenIndexes.flatMap fun i => (List.range ${BANDS.length}).flatMap fun b => (List.range ${DIRECTIONS.length}).map fun d => (i, b, d)

set_option maxRecDepth 100000 in
theorem convergeChecks :
    sendIndex.length = ${sizes[0]} ∧ sendBand.length = ${sizes[1]} ∧ sendDirection.length = ${sizes[2]} ∧
    readIndex.length = ${codes[0]} ∧ readBand.length = ${codes[1]} ∧ readDirection.length = ${codes[2]} ∧
    (sendIndex.all fun c => decide (c < ${codes[0]})) = true ∧
    (sendBand.all fun c => decide (c < ${codes[1]})) = true ∧
    (sendDirection.all fun c => decide (c < ${codes[2]})) = true ∧
    domain.length = ${domain.length} ∧
    (domain.filter fun r => roundTrip r == r).length = ${chosen.domainHits} := by
  decide

end TypeshiConverge
`;

// The same protocol for people, in typeshi: three dictionaries and a decoder.
const arr = (name, type, t) => `deadass ${name}: [${type}; ${t.length}] = [${[...t].join(", ")}];`;
const shi = [
  `// Written by node compression/converge.mjs. Do not edit by hand.`,
  `// The 12 bit code by parts that ${label[chosen.arm].toLowerCase()} produced (seed ${chosen.seed}). A message is three codes:`,
  `// ${SPLIT[0]} bits for the index, ${SPLIT[1]} for the band, ${SPLIT[2]} for the direction. Index numbers are positions in`,
  `// INDEXES of protocol.shi; bands and directions in BANDS and DIRECTIONS there.`,
  `// It gets ${chosen.domainHits} of the ${domain.length} readings built from values seen in training through, as Converge.lean proves.`,
  "",
  arr("SEND_INDEX", "u8", chosen.sender[0]),
  arr("SEND_BAND", "u8", chosen.sender[1]),
  arr("SEND_DIRECTION", "u8", chosen.sender[2]),
  arr("READ_INDEX", "u8", chosen.receiver[0]),
  arr("READ_BAND", "u8", chosen.receiver[1]),
  arr("READ_DIRECTION", "u8", chosen.receiver[2]),
  "",
  `// The three codes a sender puts on the wire for a reading.`,
  `few_understand fn encode(index: u8, band: u8, direction: u8) -> (u8, u8, u8) {`,
  `    (SEND_INDEX[index as usize], SEND_BAND[band as usize], SEND_DIRECTION[direction as usize])`,
  `}`,
  "",
  `// The reading a receiver takes three codes to mean.`,
  `few_understand fn decode(index: u8, band: u8, direction: u8) -> (u8, u8, u8) {`,
  `    (READ_INDEX[index as usize], READ_BAND[band as usize], READ_DIRECTION[direction as usize])`,
  `}`,
  "",
].join("\n");

const outputs = { "converge.json": JSON.stringify(results, null, 2) + "\n", "CONVERGE.md": md, "Converge.lean": lean, "converge.shi": shi };
const check = process.argv.includes("--check");
let stale = 0;
for (const [name, body] of Object.entries(outputs)) {
  const path = new URL(name, here);
  if (check) {
    let old = "";
    try { old = readFileSync(path, "utf8"); } catch {}
    if (old !== body) { console.error(`compression/${name} is stale. run: node compression/converge.mjs`); stale++; }
  } else writeFileSync(path, body);
}
if (stale) process.exit(1);
console.log(check ? "converge: every file matches a fresh run" : md);
