import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { start } from "../src/lib/ecology.ts";
import { relayProof, relaySource } from "../src/lib/ecology-export.ts";
import { initSync, transpile } from "../src/wasm/typeshi_wasm.js";

const world = start(1);
const perfectA = { send: [2, 0, 3, 1], read: [1, 2, 3, 0] };
const perfectB = { send: [3, 0, 1, 2], read: [1, 3, 0, 2] };
const wrong = { send: [0, 1, 2, 3], read: [1, 2, 3, 0] };
const cases = [[world.a[0], world.b[0]], [wrong, wrong], [perfectA, perfectB]];

test("compile both directions and check the exported relay outputs and scores", () => {
  initSync({ module: readFileSync(new URL("../public/typeshi.wasm", import.meta.url)) });
  for (const [a, b] of cases) {
    const result = JSON.parse(transpile(relaySource(a, b), false));
    assert.equal(result.ok, true, JSON.stringify(result.diags));
    assert.deepEqual(result.diags, []);
    assert.deepEqual(result.fns.map(([name]) => name), ["a_to_b", "b_to_a", "relay_score"]);
    const tables = [...result.rust.matchAll(/const (SEND_A|READ_A|SEND_B|READ_B): \[u8; 4\] = (\[.*?\]);/g)];
    assert.deepEqual(tables.map(m => JSON.parse(m[2])), [a.send, a.read, b.send, b.read]);
    assert.match(result.rust, /SEND_A\.map\(\|signal\| READ_B\[usize::from\(signal\)\]\)/);
    assert.match(result.rust, /SEND_B\.map\(\|signal\| READ_A\[usize::from\(signal\)\]\)/);

    const proof = relayProof(a, b);
    let score = 0;
    for (const [name, from, to] of [["aToB", a, b], ["bToA", b, a]]) {
      const outputs = from.send.map(signal => to.read[signal]);
      const hits = outputs.filter((x, i) => x === i).length;
      assert.ok(proof.includes("directions.map " + name + " = [" + outputs.join(", ") + "] := by decide"));
      assert.ok(proof.includes("hits " + name + " = " + hits + " := by decide"));
      score += hits;
    }
    assert.ok(proof.includes("hits aToB + hits bToA = " + score + " := by decide"));
    assert.equal(proof.includes("theorem roundTrip"), score === 8);
  }
});

test("both exports reject missing or malformed signal and direction values", () => {
  for (const bad of [[1], [0, 1, 2, 3, 0], new Array(4), ...[-1, 4, 1.5, NaN].map(x => [0, x, 2, 3])]) {
    for (const generate of [relaySource, relayProof]) {
      assert.throws(() => generate({ ...perfectA, send: bad }, perfectB), RangeError);
      assert.throws(() => generate(perfectA, { ...perfectB, read: bad }), RangeError);
    }
  }
});

const lean = process.env.TYPESHI_LEAN;
test("Lean accepts exact imperfect and perfect scores and rejects an inflated score", {
  skip: lean ? false : "Set TYPESHI_LEAN to the Lean 4.36.0 executable",
}, () => {
  function check(input) {
    const result = spawnSync(lean, ["--stdin"], { input, encoding: "utf8", timeout: 30000 });
    if (result.error) throw result.error;
    return result;
  }
  for (const [a, b] of cases) {
    const valid = check(relayProof(a, b));
    assert.equal(valid.status, 0, valid.stdout + valid.stderr);
  }
  const inflated = check(relayProof(wrong, wrong).replace("hits aToB + hits bToA = 0", "hits aToB + hits bToA = 1"));
  assert.equal(inflated.status, 1);
  assert.match(inflated.stdout + inflated.stderr, /decide.*is false/s);
});
