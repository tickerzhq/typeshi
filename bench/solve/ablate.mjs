#!/usr/bin/env node
// What did the evolved language's own construct do? Takes the programs its learners wrote and removes parts of it. No model, not part of the frozen protocol.
import { SETS, read, list, blocks, examples, grade } from "./lib.mjs";
import { versionOf, held } from "./run.mjs";
const v = held().at(-1), { source } = versionOf(v);
const mains = (p) => (p.match(/^fn main\b/gm) ?? []).length;
/** A program without its nth main. A main ends at the next line that is only a closing brace. */
const drop = (p, keep) => { let n = -1, skip = false; return p.split("\n").filter((l) => { if (/^fn main\b/.test(l)) skip = keep !== ++n; const out = skip; if (skip && /^}/.test(l)) skip = false; return !out; }).join("\n"); };
const ways = { "as written": (p) => p, "only its first attempt": (p) => (mains(p) > 1 ? drop(p, 0) : p), "only its last attempt": (p) => (mains(p) > 1 ? drop(p, mains(p) - 1) : p), "without the examples": (p) => p.replace(/^example .*$/gm, "") };
const answers = list(`runs/${v}`).filter((f) => /^held-\d\.raw\.md$/.test(f)).map((f) => blocks(read(`runs/${v}/${f}`)));
const all = answers.flatMap((a) => SETS.held.map((t) => a[t.id]).filter(Boolean));
console.log(`${all.length} programs: ${all.filter((p) => mains(p) > 1).length} hold more than one attempt, ${all.filter((p) => /^example /m.test(p)).length} carry examples, ${all.filter((p) => /^# rules/m.test(p)).length} start with notes`);
for (const [name, f] of Object.entries(ways)) { const r = answers.map((a) => grade(SETS.held, Object.fromEntries(Object.entries(a).map(([k, p]) => [k, f(p)])), source)); console.log(`${name}: ${r.map((x) => Object.values(x).filter((y) => y.solved).length).join(" + ")} = ${r.flatMap((x) => Object.values(x)).filter((y) => y.solved).length}`); }
/** Of the programs that failed, how many already gave a wrong answer on the two examples printed in the task, and how many stopped with an error on some hidden input. */
const shown = SETS.held.map((t) => { const [a, b] = examples(t).map((x) => x[0]); return { ...t, gen: () => a, edge: [b] }; });
for (const arm of ["ts", "v0", "notes", v]) {
  const src = versionOf(arm).source;
  let failed = 0, caught = 0, stopped = 0;
  for (const f of list(`runs/${arm}`).filter((f) => /^held-\d\.raw\.md$/.test(f))) { const a = blocks(read(`runs/${arm}/${f}`)), full = grade(SETS.held, a, src), ex = grade(shown, a, src); for (const t of SETS.held) if (!full[t.id].solved) { failed++; if (!ex[t.id].solved) caught++; if (/stopped|parse/.test(full[t.id].why)) stopped++; } }
  console.log(`${arm}: ${failed} programs failed, ${caught} of them on an example they were shown, ${stopped} by stopping with an error first`);
}
