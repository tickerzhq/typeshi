import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { start, advance, exchange, measure } from "../src/lib/ecology.ts";
import { relayProof, relaySource } from "../src/lib/ecology-export.ts";
import { plan, replay } from "./ecology-batch.mjs";

function separate(world, generations) {
  for (let i = 0; i < generations; i++) world = advance(world);
  return world;
}

test("fresh seed ranges continue when the 4,096-generation lineage rolls over", () => {
  assert.deepEqual(plan(1), { firstSeed: 1, seed: 1, generation: 64 });
  assert.deepEqual(plan(64), { firstSeed: 2017, seed: 1, generation: 4096 });
  assert.deepEqual(plan(65), { firstSeed: 2049, seed: 2, generation: 64 });
  for (const invalid of [0, -1, 1.5, NaN, 2 ** 27]) assert.throws(() => plan(invalid), RangeError);
  assert.deepEqual(replay(65).world, separate(start(2), 64));
});

test("exchange replaces generation 256 and replays identically from a saved world", () => {
  const snapshot = JSON.parse(JSON.stringify(replay(3).world));
  const exchanged = exchange(separate(snapshot, 63));
  assert.equal(exchanged.generation, 256);
  assert.deepEqual(replay(4).world, exchanged);
  assert.deepEqual(replay(5).world, separate(exchanged, 64));
});

test("the CLI retains every paired outcome and exports the lineage’s first relay", t => {
  const output = mkdtempSync(join(tmpdir(), "typeshi-ecology-test-"));
  t.after(() => rmSync(output, { recursive: true, force: true }));
  const summary = join(output, "summary.md");
  writeFileSync(summary, "Prior step\n");
  const stdout = execFileSync(process.execPath, [
    "--experimental-strip-types", fileURLToPath(new URL("ecology-batch.mjs", import.meta.url)), "2",
  ], { encoding: "utf8", env: { ...process.env, SIGNAL_OUTPUT: output, GITHUB_STEP_SUMMARY: summary } });
  const read = name => readFileSync(join(output, name), "utf8");
  assert.ok(read("summary.md").startsWith("Prior step\n"));
  assert.ok(stdout.includes(read("summary.md").slice("Prior step\n".length)));

  const { run, comparison, lineage } = JSON.parse(read("ecology-report.json"));
  assert.equal(run, 2);
  assert.deepEqual(comparison.rows.map(r => r.seed), Array.from({ length: 32 }, (_, i) => i + 33));
  const common = separate(start(33), 120);
  const first = comparison.rows[0];
  assert.deepEqual(first.before, measure(common));
  assert.deepEqual(first.separate, measure(separate(common, 120)));
  assert.deepEqual(first.exchanged, measure(separate(exchange(common), 119)));
  const deltas = comparison.rows.map(r => r.exchanged.cross - r.separate.cross);
  assert.equal(comparison.wins, deltas.filter(x => x > 0).length);
  assert.equal(comparison.ties, deltas.filter(x => x === 0).length);
  assert.equal(comparison.losses, deltas.filter(x => x < 0).length);
  assert.equal(comparison.meanDelta, deltas.reduce((a, b) => a + b, 0) / 32);
  const world = separate(start(1), 128);
  assert.deepEqual(lineage.world, world);
  assert.deepEqual(lineage.scores, measure(world));
  assert.equal(read("relay.shi"), relaySource(world.a[0], world.b[0]));
  assert.equal(read("relay.lean"), relayProof(world.a[0], world.b[0]));
});
