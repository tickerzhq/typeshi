// Program size of each version on the ten real corpus programs and on the reference answers, with no model.
//   node bench/teach/sizes.mjs
import { CORPUS, REFS, TASKS, V0, list, read, tokens, version } from "./lib.mjs";
import { parseProposal } from "./loop.mjs";
const total = (v, ps) => ps.reduce((n, p) => n + tokens(v.contract(p).trim()), 0);
const runs = list("runs").filter((d) => /^g\d+[a-z]$/.test(d));
for (const [name, code] of [["v0", V0], ...runs.map((d) => [d, parseProposal(read(`runs/${d}/proposal.raw.md`)).code])]) {
  let v; try { v = version(code); } catch { console.log(name, "does not load"); continue; }
  console.log(name, "corpus", total(v, CORPUS.map((c) => c.src)), "held-out references", total(v, TASKS.map((t) => REFS[t])));
}
