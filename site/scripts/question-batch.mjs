// From the repository root, using Node 22.18+:
// SIGNAL_OUTPUT=$(mktemp -d) node --experimental-strip-types site/scripts/question-batch.mjs [offset]
// Use a fresh directory per run. If omitted, the output directory is created in
// the system temp folder. Check translations.lean (when present) with Lean 4.36.0.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chooseSignals, featureNames, initialPolicy, stepPolicy } from "../src/lib/question-model.ts";
import { signalProof } from "../src/lib/signal-proof.ts";
import { decode, encode, train, TEST, TRAIN } from "../src/lib/signals.ts";
import { learnTranslation, selectMessages, shuffledTraining } from "../src/lib/translate.ts";

const raw = process.argv[2] ?? "0";
const offset = Number(raw);
if (process.argv.length > 3 || !/^\d+$/.test(raw) || offset > 40000) {
  throw new RangeError("Supply one integer offset from 0 through 40000.");
}
const output = process.env.SIGNAL_OUTPUT || mkdtempSync(join(tmpdir(), "typeshi-signals-"));
mkdirSync(output, { recursive: true });

const rounds = 64;
const trainStart = 100000 * offset + 10001;
const testStart = 100000 * offset + 50001;
const bytes = Array.from({ length: 256 }, (_, i) => i);

function task(seed) {
  const a = train(seed);
  const b = train(seed + 1);
  const pool = shuffledTraining(TRAIN, seed);
  const messages = pool.map(x => encode(a.sender, x));
  const read = bytes.map(x => decode(b.receiver, x));
  const fit = indices => learnTranslation(indices.map(i => [messages[i], encode(b.sender, pool[i])]));
  return { pool, messages, read, fit, sender: a.sender };
}

const training = [];
let weights = initialPolicy();
for (let i = 0; i < rounds; i++) {
  const seed = trainStart + 2 * i;
  const { messages, pool, fit, read } = task(seed);
  function reward(indices) {
    const translate = fit(indices);
    return messages.filter((m, j) => read[translate(m)] === pool[j]).length / pool.length;
  }
  const before = reward(chooseSignals(weights, messages));
  weights = stepPolicy(weights, i + 1, reward, messages);
  training.push({ seed, before, after: reward(chooseSignals(weights, messages)), weights });
}

// Evaluate only the final policy. Never use these scores to pick a checkpoint.
Object.freeze(weights);
const strategies = {};
const evaluation = [];
const proofs = [];
const proofSeeds = [];
for (let i = 0; i < rounds; i++) {
  const seed = testStart + 2 * i;
  const { sender, fit, messages, read, pool } = task(seed);
  const sent = bytes.map(x => encode(sender, x));
  const choices = {
    random: [0, 1, 2, 3],
    fixed: selectMessages(messages, 4),
    learned: chooseSignals(weights, messages),
  };
  const scores = {};
  for (const [name, indices] of Object.entries(choices)) {
    const translate = fit(indices);
    const match = x => read[translate(sent[x])] === x;
    const exact = TEST.filter(match).length;
    const all = bytes.filter(match).length;
    scores[name] = { examples: indices.map(j => pool[j]), exact, all };
    const row = strategies[name] ??= { exact: 0, perfect: 0, failures: [] };
    row.exact += exact;
    row.perfect += Number(all === bytes.length);
    if (all < bytes.length && row.failures.length < 2) {
      const input = bytes.find(x => !match(x));
      row.failures.push({ seed, input, received: read[translate(sent[input])] });
    }
    if (name === "learned" && all === bytes.length && proofs.length < 3) {
      const namespace = `Seed${seed}`;
      proofs.push(`namespace ${namespace}\n${signalProof(sent, bytes.map(translate), read)}end ${namespace}\n`);
      proofSeeds.push(seed);
    }
  }
  evaluation.push({ seed, scores });
}

const total = rounds * TEST.length;
for (const row of Object.values(strategies)) row.mean = row.exact / total;
const summary = {
  offset, rounds, trainStart, testStart, featureNames, weights, total, strategies, proofSeeds,
};
const report = { ...summary, training, evaluation };
writeFileSync(join(output, "signals-report.json"), JSON.stringify(report, null, 2) + "\n");
if (proofs.length) writeFileSync(join(output, "translations.lean"), proofs.join("\n"));

const range = first => `${first}–${first + 2 * rounds - 1}`;
console.log(`Batch ${offset}. Train seeds ${range(trainStart)}, evaluation seeds ${range(testStart)} (consecutive pairs).`);
console.log("Frozen weights", featureNames.map((name, i) => `${name} ${weights[i].toFixed(5)}`).join(", "));
for (const [name, row] of Object.entries(strategies)) {
  console.log(`${name}  ${row.exact}/${total} held out (${(100 * row.mean).toFixed(2)}% mean), ${row.perfect}/${rounds} perfect on all 256`);
  for (const { seed, input, received } of row.failures) {
    console.log(`  Seeds ${seed}, ${seed + 1} failed on input ${input}, received ${received}`);
  }
}
console.log(proofs.length
  ? `Generated translations.lean for learned transfers starting at seeds ${proofSeeds.join(", ")}.`
  : "No perfect learned transfers. No Lean file generated.");
console.log(`Report directory ${output}`);
