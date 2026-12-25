// Runs inside the box: grades raw answers with bench/solve's own grader. Answers come in on stdin, results go out on stdout.
import { readFileSync } from "node:fs";
const { SETS, blocks, grade } = await import(`${process.argv[2]}/lib.mjs`);
const { source, set, learners } = JSON.parse(readFileSync(0, "utf8"));
const all = Object.values(SETS).flat(), tasks = set.map((id) => all.find((t) => t.id === id));

// If a program known to be right does not pass, the box is broken and nothing here may be called a wrong answer.
const known = { id: "known", gen: () => 1, edge: [], solve: () => 2 };
if (!grade([known], { known: "function solve(x) { return x + 1; }" }, null).known.solved) throw new Error("the box cannot run a program known to be right");

const out = learners.map((raw) => {
  // An answer counts only for the task it was asked for.
  const programs = Object.fromEntries(tasks.map((t) => [t.id, blocks(raw[t.id] ?? "")[t.id]]));
  try { return grade(tasks, programs, source); } catch { /* one program took the grader down: find it */ }
  return Object.fromEntries(tasks.map((t) => { try { return [t.id, grade([t], programs, source)[t.id]]; } catch { return [t.id, { solved: false, tokens: 0, why: "stopped the grader" }]; } }));
});
process.stdout.write(JSON.stringify(out));
