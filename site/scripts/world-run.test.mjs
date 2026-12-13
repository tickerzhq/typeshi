import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import test from "node:test";
import { paired, summarize } from "./ecology-batch.mjs";
import { END, historyFor, original, readRun, runPath, validCode } from "../src/lib/world-run.ts";

test("every published world reproduces, including every failure and tie", () => {
  const report = JSON.parse(readFileSync(new URL("../public/lab/worlds.json", import.meta.url)));
  const rows = Array.from({ length: 128 }, (_, i) => paired(i + 1));
  assert.deepEqual(report, { forkAt: 120, finishAt: END, ...summarize(rows), rows });
  for (const row of [rows[0], rows.find(r => r.delta < 0), rows.find(r => r.delta === 0)]) {
    const replay = historyFor({ ...original, seed: row.seed, contact: 120 });
    assert.deepEqual(replay[120].score, row.before);
    assert.deepEqual(replay[END].score, row.exchanged);
  }
});

test("replay instructions are bounded and deterministic", () => {
  for (const setup of [original, { seed: 22, contact: 0, code: "1032" }, { seed: 42, contact: 239, code: "3201" }]) {
    for (const generation of [0, 7, END]) {
      const link = new URL(runPath(setup, generation), "https://typeshi.tickerz.com");
      assert.deepEqual(readRun(link.search), { setup, generation });
    }
  }
  assert.deepEqual(readRun("?seed=-1&meet=240&g=1.5&code=0012"), { setup: original, generation: 48 });
  for (const bad of ["1234", "0000", "0123x", "02", "0<12", "a321"]) assert.equal(validCode(bad), false);
});

test("visitor founders change only the intended tables and keep the same random streams", () => {
  const batch = historyFor(original);
  const changed = historyFor({ ...original, code: "3021" });
  for (const side of ["a", "b"]) {
    const ring = changed[0].world[side];
    for (const guest of ring.slice(0, 8)) {
      assert.equal(guest.send.join(""), "3021");
      assert.deepEqual(guest.send.map(d => guest.read[d]), [0, 1, 2, 3]);
    }
    assert.deepEqual(ring.slice(8), batch[0].world[side].slice(8));
  }
  assert.equal(batch[END].world.stateA, changed[END].world.stateA);
  assert.equal(batch[END].world.stateB, changed[END].world.stateB);
  assert.notDeepEqual(batch[48].score, changed[48].score);
});
