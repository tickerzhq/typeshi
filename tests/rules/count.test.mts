// The TypeScript counter typeshi writes for $LAYOFFS, run on the Labor Department's own file, against the numbers
// Tickerz published. `cargo test` runs the compiler's own counter on the same file (tests/rule.rs); this runs the
// generated one, so the two are checked against the same record.
//
//   node --experimental-strip-types tests/rules/count.test.mts
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { count, RULE_HASH, RULE_JSON } from "../../rules/layoffs/count.ts";

const root = new URL("../../", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), "utf8");

// The rule the counter carries is the rule typeshi compiled, and its hash is the one tickerz.com serves.
assert.equal(createHash("sha256").update(RULE_JSON, "utf8").digest("hex"), RULE_HASH);
assert.equal(RULE_JSON, read("rules/layoffs/rule.json").trimEnd());
assert.equal(RULE_HASH, "366fbd018f1631f043a6a21e4145e4ec60296b35de6c89c6f43bbf34f429018f");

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
// A week still filling in, or not closed yet, is not counted.
assert.equal(count(read("tests/fixtures/rules/ar539-from-2026-08-01.csv"), { since: "2026-08-01", today: "2026-11-28" }).has("2026-11-28"), false);
console.log(`ok: ${weeks.size} weeks match the published record; ${same} as first published, ${weeks.size - same} revised by the source since`);
