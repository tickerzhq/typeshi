// Offline verification: node scripts/economy.mjs
// Refresh from saved Tickerz API responses: node scripts/economy.mjs write JOBS.json UNEMP.json CPI.json CORECPI.json
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

// Git blob IDs of tickerzhq/tickerz src/data/typeshi/{ticker}.count.ts after the noUncheckedIndexedAccess change
// (Dec 26 2026), which tickerz-open's oracle/src/data/typeshi copies. No network access during a build or test.
const counters = {
  JOBS: "f838b9d124fc54e86eab4fcc4704a0f037949855",
  UNEMP: "81bbdc5e61ee675c816b084dd99c4e7e3f62fe00",
  CPI: "001b9dcc6004fc4b7f54c68a067d3fe5d5ac2ff3",
  CORECPI: "d7356f476078040d596dea3dc5782a132757cd09",
};
const tickers = Object.keys(counters);
const file = name => new URL(name, import.meta.url);
const bls = file("../../tests/fixtures/rules/bls-2026-12-13.json");
const copy = file("../public/recount/bls.json");
const economy = file("../public/recount/economy.json");
const read = path => readFileSync(path, "utf8");
const months = Array.from({ length: 11 }, (_, i) => "2026-" + String(i + 1).padStart(2, "0") + "-01");

async function counter(ticker) {
  const path = file("../../rules/" + ticker.toLowerCase() + "/count.ts");
  // The pinned files were written when the compiler was named typeshi: with that name back, every byte must match.
  const bytes = Buffer.from(readFileSync(path, "utf8").replaceAll("tock", "typeshi"));
  const blob = createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex");
  assert.equal(blob, counters[ticker], ticker + " differs from the pinned Tickerz counter");
  return process.features.typescript ? import(path.href)
    : (await import("jiti")).createJiti(import.meta.url).import(fileURLToPath(path));
}

// Use the reported value, which can include revisions. Settlement is a separate field.
export async function snapshot(replies) {
  assert.deepEqual(replies.map(r => r.ticker), tickers);
  return Promise.all(replies.map(async ({ ticker, as_of, days }) => {
    const { SERIES } = await counter(ticker);
    const reported = days.filter(d => months.includes(d.period))
      .map(({ period, value }) => ({ period, value })).sort((a, b) => a.period.localeCompare(b.period));
    return { ticker, asOf: as_of, apiUrl: "https://tickerz.com/api/v1/indices/" + ticker, series: SERIES, reported };
  }));
}

export async function verifyEconomy(data = JSON.parse(read(economy)), release = read(copy)) {
  assert.equal(release, read(bls), "The public BLS response differs from the fixture");
  assert.deepEqual(data.map(row => row.ticker), tickers);
  for (const { ticker, asOf, apiUrl, series, reported } of data) {
    const { SERIES, count } = await counter(ticker);
    assert.equal(series, SERIES);
    assert.equal(apiUrl, "https://tickerz.com/api/v1/indices/" + ticker);
    assert.equal(new Date(asOf).toISOString(), asOf);
    assert.deepEqual(reported.map(row => row.period), months, ticker + " must include each month once");
    const values = count(release, { since: months[0], today: "2026-12-13" });
    for (const { period, value } of reported) {
      assert.ok(Number.isFinite(value));
      assert.equal(value, values.get(period), ticker + " " + period + " differs from the BLS recount");
    }
  }
  return data.reduce((n, row) => n + row.reported.length, 0);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [mode, ...paths] = process.argv.slice(2);
  if (mode === "write") {
    const data = await snapshot(paths.map(path => JSON.parse(read(path))));
    const release = read(bls);
    await verifyEconomy(data, release);
    writeFileSync(copy, release);
    writeFileSync(economy, JSON.stringify(data, null, 2) + "\n");
  } else if (mode) throw Error("Expected no arguments or write followed by four saved responses");
  console.log(await verifyEconomy(), "monthly Tickerz values match the archived BLS response");
}
