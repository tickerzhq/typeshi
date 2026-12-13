// Fetch only the public list from the protocol. Score each valid marker as
// data. Neither the PR text nor any contributor code goes into the report.
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseContribution } from "../src/lib/contribution.ts";
import { learnTranslation } from "../src/lib/translate.ts";

const guide = JSON.parse(readFileSync(new URL("../public/lab/join.json", import.meta.url), "utf8"));
const training = guide.challenge.trainingInputs;
const test = Array.from({ length: 256 }, (_, i) => i).filter(x => !training.includes(x));

async function publicPulls() {
  try {
    const response = await fetch(guide.requests[1].url, {
      credentials: "omit", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Accept: "application/vnd.github+json", "User-Agent": "typeshi-signal-replay" },
    });
    if (!response.ok) return null;
    const data = await response.json();
    return Array.isArray(data) ? data.slice(0, 30) : null;
  } catch {
    return null;
  }
}

const pulls = await publicPulls();
const entries = [];
for (const pull of pulls ?? []) {
  const pr = pull?.number;
  if (!Number.isSafeInteger(pr) || pr <= 0 || entries.some(e => e.pr === pr)) continue;
  const table = parseContribution(pull.body);
  if (!table) continue;
  const decode = learnTranslation(training.map(x => [table[x], x]));
  const exact = test.filter(x => decode(table[x]) === x).length;
  const sha256 = createHash("sha256").update(Buffer.from(table)).digest("hex");
  entries.push({ pr, sha256, exact });
}

const report = { status: pulls ? "ok" : "unavailable", total: test.length, entries };
const json = JSON.stringify(report, null, 2);
console.log(json);
if (process.env.SIGNAL_OUTPUT) writeFileSync(join(process.env.SIGNAL_OUTPUT, "contributions.json"), json + "\n");
if (process.env.GITHUB_STEP_SUMMARY) {
  const summary = ["", "### Public signal submissions", ""];
  if (!pulls) summary.push("GitHub API unavailable. Submissions could not be scored.");
  else if (!entries.length) summary.push("No valid signal markers in the latest open pull requests.");
  else {
    summary.push("| PR | SHA-256 | Exact |", "| --- | --- | --- |");
    for (const { pr, sha256, exact } of entries) summary.push(`| #${pr} | ${sha256} | ${exact}/${test.length} |`);
  }
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary.join("\n") + "\n");
}
