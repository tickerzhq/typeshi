// Build the two sides independently. Rows come from the city and claims from Tickerz.
// Only bounded numbers and hexadecimal digests enter the standalone Lean source.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const digest = (s) => createHash("sha256").update(s).digest("hex");

function day(date) {
  assert.match(date, /^2026-10-(0[1-9]|[12]\d|3[01])$/);
  return Number(date.slice(-2));
}

function indexProof(name, field, total, readings) {
  const city = read(`../public/recount/${name}.rows.json`);
  const tickerz = read(`../public/recount/${name}.json`);
  const rows = JSON.parse(city);
  const { reported } = JSON.parse(tickerz);
  assert.equal(rows.length, total);
  assert.equal(reported.length, readings);
  const dates = rows.map((row) => day(row[field].slice(0, 10))).sort((a, b) => a - b);
  const claims = reported.map(({ period, value }) => {
    assert.ok(Number.isSafeInteger(value) && value > 0 && value <= total);
    return `(${day(period)}, ${value})`;
  });
  const lines = [];
  for (let i = 0; i < dates.length; i += 32) lines.push(dates.slice(i, i + 32).join(", "));
  return `namespace ${name.toUpperCase()}

-- SHA-256 of the two files in /recount/ for independent comparison.
-- ${name}.rows.json  ${digest(city)}
-- ${name}.json  ${digest(tickerz)}

def days : List Int := [
  ${lines.join(",\n  ")}]

def reported : List (Int × Nat) := [${claims.join(", ")}]

theorem readingsAgree :
    TypeshiDailyRows.ordered days = true ∧
    TypeshiDailyRows.replay 1 32 days = reported ∧
    TypeshiDailyRows.total reported = days.length ∧
    days.length = ${total} ∧ reported.length = ${readings} := by decide

end ${name.toUpperCase()}
`;
}

/**
 * The typeshi seal (src/seal.rs): six comment lines, then the replay. The sha256 covers every byte
 * after them; tickerz.com adds the ML-DSA-65 signature over the same bytes, so the file here is unsigned.
 */
export function seal(replay) {
  return `-- typeshi seal v1: sha256 and ML-DSA-65 (FIPS 204) over every byte after these six lines.
-- sha256 ${digest(replay)}
-- context typeshi-lean-replay-v1
-- public_key_sha256 none
-- public_key none
-- signature none
${replay}`;
}

export function octoberProof() {
  return seal(`-- New Orleans, October 2026. Check with Lean 4.36.0.
-- A day is an October day of month. The supplied lists contain one day per filing.
-- Lean checks the tally against all archived readings, including which days are absent.
-- The source files, JSON parsing, date extraction and hashes are outside this proof.
${read("../../lean/DailyRows.lean")}
namespace NewOrleansOctober2026
set_option maxRecDepth 30000
set_option maxHeartbeats 8000000

${indexProof("perm", "filingdate", 1175, 31)}
${indexProof("strpa", "application_date", 117, 25)}
end NewOrleansOctober2026
`);
}
