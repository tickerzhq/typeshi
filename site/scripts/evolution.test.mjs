import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runTrial, tableEra, intervene } from "../src/lib/evolution.ts";
import { synthesize } from "../src/lib/genesis-code.ts";
import { initSync, transpile } from "../src/wasm/typeshi_wasm.js";
import { evaluate, library, fingerprint } from "../src/lib/rewrites.ts";
initSync({ module: readFileSync(new URL("../public/typeshi.wasm", import.meta.url)) });
const compile = (src) => JSON.parse(transpile(src, false));
const design = { law: 102, goal: 27, symbols: 2, treatment: "E", predict: "tie", ops: "&|^" };
const round = runTrial(design, 14976270, [], (src) => compile(src).ok);

test("Granite's first hypothesis can lose, and each arm has the same held-out cases", () => {
  assert.equal(round.changes.length, 12);
  assert.deepEqual([round.control, round.treated, round.tests, round.confirmed], [87, 50, 96, false]);
  assert.deepEqual([round.silentControl, round.silentTreated], [48, 36]);
  assert.deepEqual(
    runTrial(design, 14976270, [], (src) => compile(src).ok),
    round,
  );
  assert.equal(runTrial(design, 14976270, [], () => false).candidates.length, 0);
  assert.equal(intervene(5, "RRR"), 5);
  for (const bad of [
    { ops: "^;0" },
    { ops: "^^^^^" },
    { treatment: "Z" },
    { goal: 257 },
    { symbols: 0 },
    { predict: "yes" },
  ])
    assert.throws(() => runTrial({ ...design, ...bad }, 1, [], () => true), RangeError);
});

test("automatically learned programs transfer only to exact matches", () => {
  assert.ok(round.candidates.length > 0);
  const codes = round.candidates.map((c) => c.code);
  for (const c of round.candidates) {
    assert.equal(c.mask, fingerprint(c.code));
    assert.equal(compile(c.source).ok, true);
    assert.ok(c.to < c.from);
    const item = tableEra(c.mask);
    assert.equal(synthesize(item, codes).source, c.source);
    for (let x = 0; x < 256; x++) assert.equal(evaluate(c.code, x), (c.mask >>> (x & 31)) & 1);
    assert.notEqual(synthesize(tableEra((c.mask ^ 1) >>> 0), codes).source, c.source);
    assert.deepEqual(synthesize(item, ["bad"]), synthesize(item));
  }
  assert.deepEqual(library(["0^5", "malformed"]), []);
  assert.deepEqual(library(Array(1025).fill("0")), []);
  assert.throws(() => tableEra(2 ** 32), RangeError);
});

const lean = process.env.TYPESHI_LEAN;
test("Lean checks every learned expression and rejects a false proof", { skip: !lean }, () => {
  for (const c of round.candidates) {
    const r = spawnSync(lean, ["--stdin"], { input: c.proof, encoding: "utf8", timeout: 30000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  }
  const bad = round.candidates[0].proof.replace(/def predict .+/, "def predict (_x : Nat) : Nat := 0");
  assert.equal(spawnSync(lean, ["--stdin"], { input: bad, timeout: 30000 }).status, 1);
});

const rustc = process.env.TYPESHI_RUSTC || "rustc";
test(
  "emitted Rust preserves every byte at the machine level",
  { skip: spawnSync(rustc, ["--version"]).error?.code === "ENOENT" },
  () => {
    const folder = mkdtempSync(join(tmpdir(), "typeshi-learned-"));
    try {
      const path = join(folder, "check");
      const modules = round.candidates.map(
        (c, i) =>
          "mod m" +
          i +
          " {" +
          compile(c.source).rust.split("use anchor_lang::prelude::*;")[1].split("/// Error codes.")[0] +
          "}",
      );
      const checks = round.candidates.map(
        (c, i) => "assert_eq!(m" + i + "::predict(x), ((" + c.mask + "u32 >> (x & 31)) & 1) as u8);",
      );
      const input = modules.join("\n") + "\nfn main(){ for x in 0..=255u8 {" + checks.join("\n") + "}}";
      const build = spawnSync(rustc, ["--edition=2021", "-o", path, "-"], {
        input,
        encoding: "utf8",
        timeout: 30000,
      });
      assert.equal(build.status, 0, build.stderr);
      assert.equal(spawnSync(path, [], { timeout: 30000 }).status, 0);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  },
);
