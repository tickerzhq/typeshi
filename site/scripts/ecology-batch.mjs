// SIGNAL_OUTPUT=... node --experimental-strip-types site/scripts/ecology-batch.mjs [run number]
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { start, advance, exchange, measure } from "../src/lib/ecology.ts";
import { relayProof, relaySource } from "../src/lib/ecology-export.ts";

const pairs = 32;
const forkAt = 120;
const finishAt = 240;
const fields = ["a", "b", "cross", "chance"];

export function plan(run) {
  if (!Number.isSafeInteger(run) || run < 1 || run * pairs > 0xffffffff) {
    throw new RangeError("Supply a positive run number yielding 32-bit seeds.");
  }
  return {
    firstSeed: (run - 1) * pairs + 1,
    seed: Math.floor((run - 1) / 64) + 1,
    generation: ((run - 1) % 64 + 1) * 64,
  };
}

function evolve(world, steps, periodic = false) {
  const target = world.generation + steps;
  for (let i = 0; i < steps; i++) {
    world = periodic && (world.generation + 1) % 256 === 0 ? exchange(world) : advance(world);
  }
  assert.equal(world.generation, target);
  return world;
}

function rates(world) {
  const scores = measure(world);
  for (const field of fields) {
    const x = scores[field];
    assert.ok(Number.isFinite(x) && x >= 0 && x <= 1, `Invalid ${field} rate`);
  }
  return scores;
}

export function paired(seed) {
  const common = evolve(start(seed), forkAt);
  const before = rates(common);
  // Exchange replaces one generation. Both branches finish at generation 240.
  const separate = rates(evolve(structuredClone(common), finishAt - forkAt));
  const exchanged = rates(evolve(exchange(common), finishAt - forkAt - 1));
  return { seed, before, separate, exchanged, delta: exchanged.cross - separate.cross };
}

export function summarize(rows) {
  const mean = key => Object.fromEntries(fields.map(field => [
    field, rows.reduce((sum, row) => sum + row[key][field], 0) / rows.length,
  ]));
  return {
    separate: mean("separate"),
    exchanged: mean("exchanged"),
    meanDelta: rows.reduce((sum, row) => sum + row.delta, 0) / rows.length,
    wins: rows.filter(r => r.delta > 0).length,
    ties: rows.filter(r => r.delta === 0).length,
    losses: rows.filter(r => r.delta < 0).length,
  };
}

// Rebuild from the founder so skipped runs and retries never change the lineage.
export function replay(run) {
  const { seed, generation } = plan(run);
  const world = evolve(start(seed), generation, true);
  return { seed, generation, scores: rates(world), world };
}

const percent = x => (100 * x).toFixed(2) + "%";
function summaryText({ run, comparison, lineage }) {
  const { firstSeed, wins, ties, losses, separate, exchanged, meanDelta } = comparison;
  return [
    "", `### Signal ecology, run ${run}`, "",
    `Seeds ${firstSeed}–${firstSeed + pairs - 1}. Paired worlds split at generation ${forkAt} and finished at ${finishAt}.`, "",
    "| Mean match rate | Colony A | Colony B | Across colonies | Chance |",
    "| --- | --- | --- | --- | --- |",
    ...[["Separate", separate], ["Half exchanged once", exchanged]].map(([label, scores]) =>
      `| ${label} | ${fields.map(field => percent(scores[field])).join(" | ")} |`),
    "", `Exchange changed the cross-colony score by ${(meanDelta * 100).toFixed(2)} percentage points on average. ${wins} higher, ${ties} tied, ${losses} lower.`,
    "", `Lineage seed ${lineage.seed}, generation ${lineage.generation}. Cross-colony score ${percent(lineage.scores.cross)}. Relay files use A[0] and B[0].`, "",
  ].join("\n");
}

if (import.meta.main) {
  const raw = process.argv[2] ?? "1";
  if (process.argv.length > 3 || !/^\d+$/.test(raw)) throw new RangeError("Supply one positive integer run number.");
  const run = Number(raw);
  const { firstSeed } = plan(run);
  const rows = Array.from({ length: pairs }, (_, i) => paired(firstSeed + i));
  const comparison = { firstSeed, forkAt, finishAt, ...summarize(rows), rows };
  const lineage = replay(run);
  const report = { run, comparison, lineage };
  const { a, b } = lineage.world;
  const output = process.env.SIGNAL_OUTPUT || mkdtempSync(join(tmpdir(), "typeshi-ecology-"));
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, "ecology-report.json"), JSON.stringify(report, null, 2) + "\n");
  writeFileSync(join(output, "relay.lean"), relayProof(a[0], b[0]));
  writeFileSync(join(output, "relay.shi"), relaySource(a[0], b[0]));
  const text = summaryText(report);
  console.log(text + `Report directory ${output}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}
