// Runs inside the box: grades raw answers with bench/solve's own grader. Jobs come in on stdin, results go out on stdout.
import { readFileSync } from "node:fs";
const { SETS, blocks, grade } = await import("/w/bench/solve/lib.mjs"), FRESH = (await import("/w/bench/loop/tasks.mjs")).default;
const all = [...Object.values(SETS).flat(), ...FRESH];
const known = { id: "known", gen: () => 1, edge: [], solve: () => 2 };
if (!grade([known], { known: "function solve(x) { return x + 1; }" }, null).known.solved) throw new Error("the box cannot run a program known to be right");
const one = (task, program, source) => { try { return grade([task], { [task.id]: program }, source)[task.id]; } catch { return { solved: false, tokens: 0, why: "stopped the grader" }; } };
const out = JSON.parse(readFileSync(0, "utf8")).map(({ source, gate, answers }) => {
  if (gate) { // the gate of bench/solve: its own three lessons are right on every hidden input, and what is no program stops
    const why = SETS.lessons.map((t) => [t.id, one(t, gate[t.id], source)]).filter(([, r]) => !r.solved).map(([id, r]) => `the lesson ${id}: ${r.why}`);
    if (!/stopped/.test(one({ id: "junk", gen: () => 0, edge: [], solve: () => 0 }, "@@ ) this is not ( a program", source).why ?? "")) why.push("text that is not a program does not stop with an error");
    return why;
  }
  return answers.map(([id, raw]) => one(all.find((t) => t.id === id), blocks(raw)[id], source));
});
process.stdout.write(JSON.stringify(out));
