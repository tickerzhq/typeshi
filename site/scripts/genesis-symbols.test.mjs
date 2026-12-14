import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { discover } from "../src/lib/genesis.ts";
import { compact } from "../src/lib/genesis-symbols.ts";

const inputs = Array.from({ length: 32 }, (_, i) => i);
const predict = (pair, x) => pair.read[8 * pair.send[x >> 2] + (x & 7)];

function fixture(classes) {
  const send = inputs.slice(0, 8);
  const read = Array.from({ length: 64 }, (_, i) => {
    const message = i >> 3, center = (i >> 2) & 1;
    // Deliberately distinguish some symbols on unreachable receiver views.
    if ((message & 1) !== center) return (message >> 1) & 1;
    const row = (message >> 1) % classes;
    return ((row >> (i & 3)) & 1) ^ center;
  });
  return { genome: { law: 110, goal: 150, symbols: 8 }, culture: { send, read } };
}

test("reuse IDs across centers and ignore unreachable receiver views", () => {
  for (const n of [1, 2, 3, 4]) {
    const era = fixture(n);
    const result = compact(era);
    assert.equal(result.originalBits, 3);
    assert.equal(result.symbols, n);
    assert.equal(result.bits, [0, 1, 2, 2][n - 1]);
    assert.equal(result.read.length, n * 8);
    assert.deepEqual(inputs.map(x => predict(result, x)), inputs.map(x => predict(era.culture, x)));
  }
});

// Brute force every possible sender with a smaller alphabet for each center.
// A receiver exists exactly when no single table cell has conflicting labels.
function possible(culture, center, n) {
  for (let code = 0; code < n ** 4; code++) {
    const cells = [];
    let valid = true;
    for (const x of inputs) {
      if (((x >> 2) & 1) !== center) continue;
      const symbol = Math.floor(code / n ** (x >> 3)) % n;
      const i = symbol * 8 + (x & 7);
      const label = predict(culture, x);
      if (cells[i] !== undefined && cells[i] !== label) valid = false;
      cells[i] = label;
    }
    if (valid) return true;
  }
  return false;
}

test("every learned output survives and no smaller sender can reproduce it", () => {
  for (const symbols of [1, 2, 4, 8]) {
    for (const era of discover({ law: 110, goal: 150, symbols }, 1, 6)) {
      const snapshot = structuredClone(era);
      const result = compact(era);
      assert.deepEqual(era, snapshot);
      assert.ok(result.bits <= result.originalBits);
      assert.ok(result.send.every(m => m >= 0 && m < result.symbols));
      assert.deepEqual(inputs.map(x => predict(result, x)), inputs.map(x => predict(era.culture, x)));
      const n = result.symbols - 1;
      assert.ok(!possible(era.culture, 0, n) || !possible(era.culture, 1, n));
    }
  }
});

test("reject invalid or incomplete tables before emitting Lean", () => {
  const { genome, culture } = fixture(2);
  for (const bad of [{ send: culture.send.with(0, 8) }, { read: culture.read.with(0, 2) },
    { send: new Array(8) }, { read: culture.read.slice(1) }]) {
    assert.throws(() => compact({ genome, culture: { ...culture, ...bad } }), RangeError);
  }
});

const lean = process.env.TYPESHI_LEAN;
test("Lean accepts all four alphabet sizes and rejects a changed prediction", {
  skip: lean ? false : "Set TYPESHI_LEAN to the Lean 4.36.0 executable",
}, () => {
  const check = input => spawnSync(lean, ["--stdin"], { input, encoding: "utf8", timeout: 30000 });
  for (const n of [1, 2, 3, 4]) {
    const result = check(compact(fixture(n)).proof);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
  const proof = compact(fixture(4)).proof;
  const broken = check(proof.replace("smallRead : List Nat := [0", "smallRead : List Nat := [1"));
  assert.equal(broken.status, 1);
  assert.match(broken.stdout + broken.stderr, /decide.*is false/s);
});
