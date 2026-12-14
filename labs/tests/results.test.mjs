import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync, readFileSync} from "node:fs";
import {results} from "../app/results.ts";

test("every result names a committed data file and states each part", () => {
  assert.equal(new Set(results.map((r) => r.id)).size, results.length);
  for (const r of results) {
    assert.ok(existsSync(new URL("../public" + r.data, import.meta.url)), r.data);
    for (const key of ["question", "method", "value", "unit", "compare", "means"]) assert.ok(r[key].length > 2, r.id + " " + key);
    assert.match(r.question, /\?$/);
    assert.doesNotMatch(Object.values(r).join(" "), /[–—!]|NaN|undefined/);
  }
});

test("the inheritance result shows the next run using the last one", () => {
  const r = results.find((x) => x.id === "inheritance");
  const scratch = Number(r.compare.split(" ")[0]);
  assert.ok(Number(r.value) < scratch / 2, r.value + " vs " + scratch);
});

test("llms.txt points at the results twin", () => {
  assert.match(readFileSync(new URL("../public/llms.txt", import.meta.url), "utf8"), /labs\.tickerz\.com\/results\.md/);
});
