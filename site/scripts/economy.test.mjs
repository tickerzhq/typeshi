import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { snapshot, verifyEconomy } from "./economy.mjs";

const read = () => JSON.parse(readFileSync(new URL("../public/recount/economy.json", import.meta.url), "utf8"));

test("the four pinned Tickerz counters reproduce all 44 public readings from BLS", async () => {
  assert.equal(await verifyEconomy(), 44);
});

test("retain only January through November values, including revisions and zero", async () => {
  const data = read();
  const replies = data.map(({ ticker, asOf, reported }) => ({
    ticker, as_of: asOf,
    days: [
      { period: "2025-12-01", value: 99 },
      ...reported.map(row => ({ ...row, settlement_value: row.value + 1 })).reverse(),
      { period: "2026-12-01", value: 99 },
    ],
  }));
  assert.deepEqual(await snapshot(replies), data);
});

test("reject a changed reading or missing month", async () => {
  const data = read();
  data[3].reported[5].value += 0.1;
  await assert.rejects(verifyEconomy(data), /CORECPI 2026-06-01/);
  data[0].reported.pop();
  await assert.rejects(verifyEconomy(data), /JOBS must include each month/);
});

test("the browser runs the same four generated counters", () => {
  for (const { ticker } of read()) {
    const name = ticker.toLowerCase();
    const source = new URL("../../rules/" + name + "/count.ts", import.meta.url);
    const bundled = new URL("../src/generated/recount/" + name + ".count.ts", import.meta.url);
    assert.equal(readFileSync(bundled, "utf8"), readFileSync(source, "utf8"));
  }
});
