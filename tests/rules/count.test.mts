// The TypeScript counter typeshi writes for $LAYOFFS, run on the Labor Department's own file, against the numbers
// Tickerz published. `cargo test` runs the compiler's own counter on the same file (tests/rule.rs); this runs the
// generated one, so the two are checked against the same record.
//
//   node --experimental-strip-types tests/rules/count.test.mts
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { BINDINGS_JSON, CODE_HASH, count, exact, RULE_HASH, RULE_JSON } from "../../rules/layoffs/count.ts";

const root = new URL("../../", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), "utf8");

// The rule the counter carries is the rule typeshi compiled, and its hash is the one tickerz.com serves.
assert.equal(createHash("sha256").update(RULE_JSON, "utf8").digest("hex"), RULE_HASH);
assert.equal(RULE_JSON, read("rules/layoffs/rule.json").trimEnd());
assert.equal(RULE_HASH, "366fbd018f1631f043a6a21e4145e4ec60296b35de6c89c6f43bbf34f429018f");
// The code hash covers the rule hash and every column binding the counter reads.
assert.equal(createHash("sha256").update(BINDINGS_JSON, "utf8").digest("hex"), CODE_HASH);
const bindings = JSON.parse(BINDINGS_JSON);
assert.deepEqual([bindings.rule_hash, bindings.row, bindings.period, bindings.value], [RULE_HASH, "st", "rptdate", "c3"]);

// Values are exact integers at 10^-18, the same as the Rust counter's (tests/rule.rs, EXACT_CASES), so a sum does not
// depend on row order: in floating point 0.964 + 0.517 + 0.424 is 1.90 or 1.91 by order; exactly it is 1.905.
const cases: [string, bigint][] = [
  ["0.964", 964_000_000_000_000_000n],
  ["-4.5", -4_500_000_000_000_000_000n],
  ["1e3", 1_000_000_000_000_000_000_000n],
  ["2.5e-18", 3n],
  ["-2.5e-18", -3n],
  ["2.4e-19", 0n],
  ["1.23456789012345678949", 1_234_567_890_123_456_789n],
  [".5", 500_000_000_000_000_000n],
];
for (const [s, want] of cases) assert.equal(exact(s), want, s);
assert.equal(exact("NaN"), null);
assert.equal(exact("1e400"), null);
for (const order of [["0.964", "0.517", "0.424"], ["0.424", "0.517", "0.964"], ["0.517", "0.964", "0.424"]]) {
  assert.equal(order.map((v) => exact(v)!).reduce((a, b) => a + b), 1_905_000_000_000_000_000n);
}

// Every week in the published record (tickerzhq/tickerz-open prints/LAYOFFS.csv): the counter gives the value the
// record holds today; where the Labor Department revised a week after Tickerz signed it, the record says so.
const weeks = count(read("tests/fixtures/rules/ar539-from-2026-08-01.csv"), { since: "2026-08-01", today: "2026-12-07" });
const prints = read("tests/fixtures/rules/layoffs-prints-from-2026-08-01.csv").trim().split("\n").slice(1).map((l) => l.split(","));
assert.equal(weeks.size, prints.length, "one counted week per published week");
let same = 0;
for (const [, period, value, settlement, revised] of prints) {
  assert.equal(weeks.get(period), Number(value), period);
  if (revised === "false") { assert.equal(weeks.get(period), Number(settlement), period); same++; }
}
// The real file with its rows reversed counts the same.
const file = read("tests/fixtures/rules/ar539-from-2026-08-01.csv").trimEnd().split("\n");
const reversed = [file[0], ...file.slice(1).reverse()].join("\n");
assert.deepEqual([...count(reversed, { since: "2026-08-01", today: "2026-12-07" })], [...weeks]);
// A day that does not exist is no period: 2025-02-29 would otherwise roll to Saturday, March 1.
const fake = read("tests/fixtures/rules/ar539-from-2026-08-01.csv").replaceAll('"2026-11-28"', '"2025-02-29"');
assert.equal([...count(fake, { since: "2025-01-01", today: "2026-12-07" }).keys()].some((k) => k.startsWith("2025")), false);
// A week still filling in, or not closed yet, is not counted.
assert.equal(count(read("tests/fixtures/rules/ar539-from-2026-08-01.csv"), { since: "2026-08-01", today: "2026-11-28" }).has("2026-11-28"), false);
console.log(`ok: ${weeks.size} weeks match the published record; ${same} as first published, ${weeks.size - same} revised by the source since`);

// The four monthly counters read the same multi-series response. Published units here,
// scaled integers in the Rust CLI. The cross-language test checks every date and value.
const release = read("tests/fixtures/rules/bls-2026-12-13.json");
for (const [name, november] of [["jobs", -6000], ["unemp", 4], ["cpi", -0.1], ["corecpi", 0.2]] as const) {
  const counter = await import(`../../rules/${name}/count.ts`);
  assert.equal(createHash("sha256").update(counter.RULE_JSON).digest("hex"), counter.RULE_HASH);
  assert.equal(createHash("sha256").update(counter.BINDINGS_JSON).digest("hex"), counter.CODE_HASH);
  const bindings = JSON.parse(counter.BINDINGS_JSON);
  assert.deepEqual([bindings.rule_hash, bindings.series, bindings.transform, bindings.release],
    [counter.RULE_HASH, counter.SERIES, counter.TRANSFORM, counter.RELEASE]);
  const options = { since: "2026-11-01", today: "2026-12-13" };
  const expected = [["2026-11-01", november]];
  assert.deepEqual([...counter.count(release, options)], expected, name);
  const reversed = JSON.parse(release);
  reversed.Results.series.reverse();
  for (const series of reversed.Results.series) series.data.reverse();
  assert.deepEqual([...counter.count(JSON.stringify(reversed), options)], expected, name);
  assert.equal(counter.count(release, { ...options, today: "2026-11-30" }).size, 0, name);
}
console.log("ok: the monthly counters use a closed month and its base in the same release");

// Two rules, one question: were more than 25,000 jobs added in September 2026? The Bureau's answers of 2026-10-05
// and 2026-12-13 are the same bytes for both, and each counter reads only the version its rule names.
const releases = ["2026-10-05", "2026-12-13"].map((recorded) => ({ recorded, text: read(`examples/vintage/releases/${recorded}.json`) }));
const answers: boolean[] = [];
for (const [name, value, recorded] of [["jobs_first", 29000, "2026-10-05"], ["jobs_as_of", 3000, "2026-12-13"]] as const) {
  const counter = await import(`../../examples/vintage/${name}/count.ts`);
  assert.equal(createHash("sha256").update(counter.RULE_JSON).digest("hex"), counter.RULE_HASH);
  assert.equal(JSON.parse(counter.RULE_JSON).vintage.kind, counter.VINTAGE);
  const reading = counter.count(releases, { today: "2026-12-23" }).get("2026-09-01");
  assert.deepEqual(reading, { value, recorded }, name);
  assert.throws(() => counter.count(release), /dated_copies_needed/, name);
  answers.push(reading.value > 25_000);
}
assert.deepEqual(answers, [true, false]);
console.log("ok: September 2026 is 29,000 jobs as first published and 3,000 as it stood on 2026-12-13");
