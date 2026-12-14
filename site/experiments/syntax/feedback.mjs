// The follow-up: compiler feedback from the selected grammar's misses, for a second, disjoint batch.
//
// The rule was fixed before any answer was read. Take every first-run B answer that missed. If it does not
// parse, keep the parser's message; if it parses but `typeshi check` refuses it, keep the compiler's first
// error line. Those messages, deduplicated, become one extra instruction for the next sessions. No reference
// program and no graded answer is ever edited or shown. With no misses there is nothing to feed back, and the
// follow-up batch is not run: the report says so.
import { readFileSync, writeFileSync } from "node:fs";
import { evaluation, grade } from "./experiment.mjs";
import { wasmCheck } from "../compiler.mjs";

const file = (name) => new URL(name, import.meta.url);
const read = (name) => readFileSync(file(name), "utf8");
const plan = JSON.parse(read("plan.json"));

const B = plan.views.B;
const { rows } = grade(B, evaluation, read("B.prompt.txt"), read("B.answer.txt"));
const misses = rows.filter((r) => !r.exact);
const messages = new Set();
for (const r of misses) {
  if (!r.parsed) messages.add(r.error);
  else if (r.compiles === false) messages.add(wasmCheck(r.text + "\n").out.split("\n")[0]);
}
const guidance = messages.size ? "Earlier answers in this syntax were refused with: " + [...messages].sort().join("; ") + "\n" : "";
const result = {
  rule: "compiler and parser messages from first-run B misses",
  misses: misses.map((r) => r.task), guidance,
  ran: false, reason: guidance ? "guidance found; the follow-up batch has not been collected" : "B missed nothing, so there is no feedback to test",
  outputs: {},
};
const report = JSON.stringify(result, null, 2) + "\n";
const target = file("../../src/app/scoreboard/feedback.json");
if (process.argv[2] === "write") writeFileSync(target, report);
else if (readFileSync(target, "utf8") !== report) throw Error("Stale feedback report");
console.log(report);
