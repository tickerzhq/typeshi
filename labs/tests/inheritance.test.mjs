import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

test("each recorded search pins down exactly one limit", () => {
  const raw = readFileSync("public/inheritance.json");
  assert.equal(createHash("sha256").update(raw).digest("hex"), "d2bf247c787e03b84cda6689c8c9841fb41b8e12efe1d187f227e6a7338a3fc5");
  const rows = JSON.parse(raw.toString());
  assert.equal(rows.length, 276);
  for (const row of rows) {
    for (const probes of Object.values(row.traces)) {
      assert.ok(Array.isArray(probes));
      let lo = 0, hi = 255;
      for (const x of probes) {
        assert.ok(Number.isInteger(x) && x >= 0 && x <= 255);
        if (x <= row.answer) lo = Math.max(lo, x);
        else hi = Math.min(hi, x - 1);
      }
      assert.equal(lo, row.answer);
      assert.equal(hi, row.answer);
    }
  }
});
