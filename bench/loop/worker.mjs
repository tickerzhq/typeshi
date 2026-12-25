// Runs inside the box: grades raw answers with bench/solve's own grader. Jobs come in on stdin, results go out on stdout.
import { readFileSync } from "node:fs";
const { SETS, blocks, grade, hidden, execute, same } = await import("/w/bench/solve/lib.mjs"), FRESH = (await import("/w/bench/loop/tasks.mjs")).default;
const all = [...Object.values(SETS).flat(), ...FRESH];
const known = { id: "known", gen: () => 1, edge: [], solve: () => 2 };
if (!grade([known], { known: "function solve(x) { return x + 1; }" }, null).known.solved) throw new Error("the box cannot run a program known to be right");
const one = (task, program, source) => { try { return grade([task], { [task.id]: program }, source)[task.id]; } catch { return { solved: false, tokens: 0, why: "stopped the grader" }; } };
const out = JSON.parse(readFileSync(0, "utf8")).map(({ source, gate, answers, explain }) => {
  if (explain) { // for the loop's proposer, practice tasks only: the first input a program gets wrong, the right answer and what it gave
    const [id, raw] = explain, h = hidden(all.find((t) => t.id === id)), p = blocks(raw)[id];
    try { const r = execute([{ source, call: "run(__p,JSON.parse(__i))", program: p, inputs: h.map((x) => x[0]) }])[0], i = r.findIndex((o, k) => !("ok" in o && same(o.ok, h[k][1]))); return i < 0 ? null : { input: h[i][0], right: h[i][1], gave: "err" in r[i] ? `error: ${r[i].err}` : r[i].ok }; } catch { return null; }
  }
  if (gate) { // the gate of bench/solve: its own three lessons are right on every hidden input, and what is no program stops
    const why = SETS.lessons.map((t) => [t.id, one(t, gate[t.id], source)]).filter(([, r]) => !r.solved).map(([id, r]) => `the lesson ${id}: ${r.why}`);
    if (!/stopped/.test(one({ id: "junk", gen: () => 0, edge: [], solve: () => 0 }, "@@ ) this is not ( a program", source).why ?? "")) why.push("text that is not a program does not stop with an error");
    return why;
  }
  return answers.map(([id, raw]) => one(all.find((t) => t.id === id), blocks(raw)[id], source));
});
process.stdout.write(JSON.stringify(out));
