import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { synthesize } from "../src/lib/genesis-code.ts";
import { discover, target } from "../src/lib/genesis.ts";
import { initSync, transpile } from "../src/wasm/typeshi_wasm.js";

initSync({ module: readFileSync(new URL("../public/typeshi.wasm", import.meta.url)) });
const genome = { law: 110, goal: 150, symbols: 2 };
const [era] = discover(genome, 1, 1);
const simple = read => ({ ...era, culture: { send: Array(8).fill(0), read: [...read, ...read] } });
const cases = [
  era,
  simple([1, 0, 0, 0, 0, 0, 0, 0]),
  simple([0, 1, 1, 0, 0, 1, 1, 0]),
  simple(Array(8).fill(1)),
  discover(genome, 10, 5)[4],
];
const reference = ({ culture: { send, read } }, x) => read[8 * send[(x & 31) >> 2] + (x & 7)];

function compile(era) {
  const result = JSON.parse(transpile(synthesize(era).source, false));
  assert.equal(result.ok, true, JSON.stringify(result.diags));
  assert.deepEqual(result.diags, []);
  assert.match(result.rust, /pub fn predict\(x: u8\) -> u8/);
  return result.rust;
}

test("search selects different executable predictors and recounts accuracy from the genome", () => {
  const kinds = new Set();
  for (const item of cases) {
    const result = synthesize(item);
    kinds.add(result.kind);
    assert.deepEqual(result, synthesize({ ...item, final: -1 }));
    assert.equal(result.bytes, Buffer.byteLength(result.source));
    assert.ok(result.bytes < result.baseline);
    const inputs = Array.from({ length: 32 }, (_, x) => x);
    const hits = inputs.filter(x => reference(item, x) === target(item.genome, x)).length;
    assert.ok(result.proof.includes("theorem exactScore : hits = " + hits + " := by decide"));
    compile(item);
  }
  assert.deepEqual(kinds, new Set(["Packed lookup", "Bit expression", "Masked comparison"]));
});

test("invalid genomes and culture tables fail before emission", () => {
  for (const bad of [{ law: -1 }, { goal: 256 }, { symbols: 3 }, { law: NaN }]) {
    assert.throws(() => synthesize({ ...era, genome: { ...genome, ...bad } }), RangeError);
  }
  for (const bad of [
    { send: new Array(8) }, { send: era.culture.send.with(0, 2) }, { read: [] },
    { read: era.culture.read.with(0, 0.5) }, { read: era.culture.read.with(0, "1") },
  ]) assert.throws(() => synthesize({ ...era, culture: { ...era.culture, ...bad } }), RangeError);
});

const rustc = process.env.TYPESHI_RUSTC || "rustc";
test("execute the emitted Rust on every byte, including the upper three ignored bits", {
  skip: spawnSync(rustc, ["--version"]).error?.code === "ENOENT" && "Set TYPESHI_RUSTC to rustc",
}, () => {
  // Keep compiler output verbatim between the Anchor import and generated error enum.
  const modules = cases.map((item, i) => {
    const rust = compile(item);
    const body = rust.split("use anchor_lang::prelude::*;")[1].split("/// Error codes.")[0];
    return "mod case" + i + " {" + body + "}";
  });
  const checks = cases.map((item, i) => {
    const expected = Array.from({ length: 32 }, (_, x) => reference(item, x));
    return "for x in 0..=255u8 { assert_eq!(case" + i + "::predict(x), " + JSON.stringify(expected) + "[usize::from(x & 31)]); }";
  });
  const dir = mkdtempSync(join(tmpdir(), "typeshi-predict-"));
  try {
    const exe = join(dir, "predict" + (process.platform === "win32" ? ".exe" : ""));
    const input = modules.join("\n") + "\nfn main() {\n" + checks.join("\n") + "\n}";
    const build = spawnSync(rustc, ["--edition=2021", "-o", exe, "-"], { input, encoding: "utf8", timeout: 30000 });
    assert.equal(build.status, 0, build.stderr);
    const run = spawnSync(exe, [], { encoding: "utf8", timeout: 30000 });
    assert.equal(run.status, 0, run.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const lean = process.env.TYPESHI_LEAN;
test("Lean verifies every implementation and rejects false predictions and scores", {
  skip: lean ? false : "Set TYPESHI_LEAN to Lean 4.36.0",
}, () => {
  const check = input => spawnSync(lean, ["--stdin"], { input, encoding: "utf8", timeout: 30000 });
  for (const item of cases) {
    const result = check(synthesize(item).proof);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
  const { proof } = synthesize(era);
  for (const wrong of [
    proof.replace(/def predict .+/, "def predict (_x : Nat) : Nat := 0"),
    proof.replace(/hits = \d+/, "hits = 33"),
  ]) {
    const result = check(wrong);
    assert.equal(result.status, 1);
    assert.match(result.stdout + result.stderr, /decide.*is false/s);
  }
});
