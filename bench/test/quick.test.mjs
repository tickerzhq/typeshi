// The quick build gives the answers of the full build, stops included, and builds its runtime once.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { build, quick } from "../compiler/tock.mjs";
import { FRESH } from "../loop/kit.mjs";
const { hidden } = await import("../solve/lib.mjs");
test("the quick build answers as the full build does", () => {
  const dir = mkdtempSync(join(tmpdir(), "quick-")), was = process.env.XDG_CACHE_HOME; process.env.XDG_CACHE_HOME = join(dir, "cache");
  try {
    const right = JSON.parse(readFileSync(new URL("../compiler/runs/right.json", import.meta.url), "utf8")).filter((x) => x.lang === "g1b"), one = (t) => right.find((x) => x.task === t);
    const stops = { program: 'fn main(input) { if input == 1 { return input / 0 }\n if input == 2 { while true { } }\n return [input, "\\u00e9", {"k": null}] }', inputs: [0, 1, 2, "x"] };
    const programs = [...["auction", "seats"].map((t) => ({ program: one(t).program, inputs: hidden(FRESH.find((f) => f.id === t)).map((x) => x[0]) })), stops], age = [];
    for (const [i, p] of programs.entries()) {
      writeFileSync(join(dir, "in.json"), JSON.stringify(p.inputs)); const rows = [build, quick].map((how) => { how(p.program, join(dir, "prog")); execFileSync(join(dir, "prog"), ["in.json", "0"], { cwd: dir }); return JSON.parse(readFileSync(join(dir, "out.json"), "utf8")).rows; });
      assert.equal(rows[0].length, p.inputs.length); assert.deepEqual(rows[1], rows[0]); if (p === stops) assert.deepEqual(rows[1].map((r) => "ok" in r), [true, false, false, true]);
      const kept = readdirSync(join(dir, "cache/tock")); assert.equal(kept.length, 1); age.push(statSync(join(dir, "cache/tock", kept[0], "librt.rlib")).mtimeMs);
    }
    assert.equal(new Set(age).size, 1);
  } finally { if (was === undefined) delete process.env.XDG_CACHE_HOME; else process.env.XDG_CACHE_HOME = was; rmSync(dir, { recursive: true, force: true }); }
});
