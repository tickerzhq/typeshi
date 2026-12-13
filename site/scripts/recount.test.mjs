import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as perm from "../src/generated/recount/perm.count.ts";
import * as strpa from "../src/generated/recount/strpa.count.ts";
import { initSync, rule } from "../src/wasm/typeshi_wasm.js";
import { octoberProof } from "./recount-proof.mjs";

initSync({ module: readFileSync(new URL("../public/typeshi.wasm", import.meta.url)) });
const read = (file) => readFileSync(new URL(`../public/recount/${file}`, import.meta.url), "utf8");
const october = { since: "2026-10-01", today: "2026-11-01" };

test("the Lean download contains exactly the city's supplied dates and Tickerz readings", () => {
  assert.equal(read("october.lean"), octoberProof());
});

for (const [name, counter, total, missing] of [
  ["perm", perm, 1175, []],
  ["strpa", strpa, 117, [3, 4, 18, 20, 25, 31]],
]) {
  const sample = JSON.parse(read(`${name}.json`));
  const text = read(`${name}.rows.json`);
  const rows = JSON.parse(text);

  test(`${name}: the browser compiler reproduces the public rule and code hashes`, () => {
    const file = `${name}.shi`;
    const result = JSON.parse(rule(read(file), file));
    assert.equal(result.ok, true, JSON.stringify(result.diags));
    assert.equal(result.hash, counter.RULE_HASH);
    assert.equal(result.code_hash, counter.CODE_HASH);
  });

  test(`${name}: the public counter reproduces every October reading and leaves gaps unreported`, () => {
    assert.equal(sample.ticker, name.toUpperCase());
    assert.equal(sample.datasetUrl, counter.FILE);
    assert.equal(sample.field, JSON.parse(counter.BINDINGS_JSON).period);
    assert.equal(sample.start, october.since);
    assert.equal(sample.end, "2026-10-31");
    assert.equal(rows.length, total);
    for (const row of rows) {
      assert.deepEqual(Object.keys(row), [sample.field]);
      assert.match(row[sample.field], /^2026-10-\d\dT/);
    }

    const counts = counter.count(text, october);
    assert.deepEqual(Array.from(counts, ([period, value]) => ({ period, value })), sample.reported);
    assert.equal([...counts.values()].reduce((sum, value) => sum + value, 0), total);
    assert.equal(counts.size, 31 - missing.length);
    for (const day of missing) assert.equal(counts.has(`2026-10-${String(day).padStart(2, "0")}`), false);
  });

  test(`${name}: removing one city record changes only its day's reading`, () => {
    const period = rows[0][sample.field].slice(0, 10);
    const expected = new Map(sample.reported.map((r) => [r.period, r.value]));
    assert.ok(expected.get(period) > 1);
    expected.set(period, expected.get(period) - 1);
    assert.deepEqual(counter.count(JSON.stringify(rows.slice(1)), october), expected);
  });
}
