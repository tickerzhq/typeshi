// Bounded synthetic repair using the same compiler and $LAYOFFS source as the site.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { initSync, rule } from "../../src/wasm/typeshi_wasm.js";

const file = path => new URL(path, import.meta.url);
const { rule: fixture } = JSON.parse(readFileSync(file("../../src/generated/content.json"), "utf8"));
initSync({ module: readFileSync(file("../../public/typeshi.wasm")) });
const compile = src => JSON.parse(rule(src, fixture.file));
const original = compile(fixture.src);
assert.ok(original.ok && original.hash === fixture.hash && original.code_hash === fixture.codeHash);

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const settings = days.flatMap(day => [false, true].map(adjusted => ({ day, adjusted })));

function withWords({ day, adjusted }) {
  return fixture.src
    .replace("The week ends Saturday.", `The week ends ${day}.`)
    .replace("Not seasonally adjusted.", adjusted ? "Seasonally adjusted." : "Not seasonally adjusted.");
}

function withCode(words, { day, adjusted }) {
  return words
    .replace("period week ending saturday", "period week ending " + day.toLowerCase())
    .replace("not seasonally_adjusted;", adjusted ? "seasonally_adjusted;" : "not seasonally_adjusted;");
}

function errors(result) {
  assert.ok(!result.ok && result.diags.length > 0);
  assert.ok(result.diags.every(d => d.code === "SHI009" && d.severity === "error"));
  return result.diags.length;
}

// Neither strategy sees the target. Try the same single-field edits in the same order.
function search(start, check, keepImprovements) {
  let current = start;
  let cost = errors(check(start));
  const edits = [
    { adjusted: !start.adjusted },
    ...days.filter(day => day !== start.day).map(day => ({ day })),
  ];
  for (const edit of edits) {
    const candidate = { ...current, ...edit };
    const result = check(candidate);
    if (result.ok) return { candidate, result };
    const nextCost = errors(result);
    if (keepImprovements && nextCost < cost) {
      current = candidate;
      cost = nextCost;
    }
  }
}

const report = {
  synthetic: true, targets: settings.length, cases: 0, oneField: 0, twoFields: 0, maxAttempts: days.length,
  control: { repaired: 0, attempts: 0 },
  feedback: { repaired: 0, attempts: 0 },
};
for (const target of settings) {
  const words = withWords(target);
  const reference = withCode(words, target);
  const expected = compile(reference);
  assert.ok(expected.ok && expected.hash && expected.code_hash);
  for (const start of settings) {
    if (start === target) continue;
    report.cases++;
    if (start.day === target.day || start.adjusted === target.adjusted) report.oneField++;
    else report.twoFields++;

    for (const method of ["control", "feedback"]) {
      let checks = 0;
      const accepted = search(start, candidate => {
        checks++;
        return compile(withCode(words, candidate));
      }, method === "feedback");
      const attempts = checks - 1; // Both strategies first diagnose the untouched input.
      assert.ok(attempts > 0 && attempts <= report.maxAttempts);
      report[method].attempts += attempts;
      if (!accepted) continue;
      const { candidate, result } = accepted;
      if (withCode(words, candidate) === reference && result.hash === expected.hash && result.code_hash === expected.code_hash) {
        report[method].repaired++;
      }
    }
  }
}

const output = file("../../src/app/scoreboard/repair.json");
const json = JSON.stringify(report, null, 2) + "\n";
if (process.argv[2] === "write") writeFileSync(output, json);
else assert.equal(readFileSync(output, "utf8"), json, "Stale repair report");
process.stdout.write(json);
