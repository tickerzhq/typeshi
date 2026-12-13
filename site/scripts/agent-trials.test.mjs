import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { initSync, transpile } from "../src/wasm/typeshi_wasm.js";
import { signalSource } from "../src/lib/signal-proof.ts";
import report from "../public/lab/agent-trials.json" with { type: "json" };
import guide from "../public/lab/join.json" with { type: "json" };

test("replay the three independent codebooks and the receivers’ predictions", () => {
  for (const trial of report.trials) {
    const data = JSON.parse(readFileSync(new URL("../experiments/signals/" + trial.digest + ".json", import.meta.url)));
    const table = [...Buffer.from(data.encoding, "hex")];
    assert.deepEqual(trial.examples, guide.challenge.trainingInputs.map(x => [x, table[x]]));
    assert.ok(report.test.every(x => !guide.challenge.trainingInputs.includes(x)));
    assert.deepEqual(trial.signals, report.test.map(x => table[x]));
    assert.deepEqual(trial.prediction, trial.signals.map(x => table.indexOf(x)));
  }
});

test("compile a channel exported by the lab, checking every table entry", () => {
  initSync({ module: readFileSync(new URL("../public/typeshi.wasm", import.meta.url)) });
  const inputs = Array.from({ length: 256 }, (_, i) => i);
  const tables = [inputs.map(i => i ^ 42), inputs.map(i => i ^ 71), inputs.map(i => i ^ 42 ^ 71)];
  const result = JSON.parse(transpile(signalSource(...tables), false));
  assert.equal(result.ok, true, JSON.stringify(result.diags));
  assert.deepEqual(result.diags, []);
  assert.match(result.rust, /pub fn round_trip/);
  for (const [i, name] of ["SEND", "TRANSLATE", "RECEIVE"].entries()) {
    const code = result.rust.match(new RegExp(name + "[^=]*= \\[([^\\]]+)\\]"))[1];
    assert.deepEqual(code.match(/\d+/g).map(Number), tables[i]);
  }
});
