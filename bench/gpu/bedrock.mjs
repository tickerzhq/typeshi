#!/usr/bin/env node
// Open models on Amazon Bedrock as learners. The same prompts and grader as the GPU run, and an experiment of its own.
//   node bench/gpu/bedrock.mjs job <model name> <file>   the job bedrock.py runs, for the stage in bedrock.json
//   node bench/gpu/bedrock.mjs grade <stage> <folder>    grade saved answers in the box, write results.json beside them
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HERE, job, results, seedsOf } from "./lib.mjs";

const B = JSON.parse(readFileSync(join(HERE, "bedrock.json"), "utf8")), [cmd, a, b] = process.argv.slice(2);
const COMPARE = [["g1b", "v0"], ["g1b", "notes"], ["g1b", "scrambled"], ["g1b", "ts"], ["v0", "ts"], ["notes", "v0"]];
const planOf = (stage) => { const s = B.stages[stage]; if (!s) throw new Error(`no stage ${stage}`); return { name: `bedrock-${stage}`, ...s, models: B.models, compare: COMPARE.filter((c) => c.every((x) => s.arms.includes(x))) }; };
if (cmd === "job") {
  const plan = planOf(B.stage), model = B.models.find((m) => m.name === a); if (!model) throw new Error(`no model ${a}`);
  writeFileSync(b, JSON.stringify({ ...job(plan, model, seedsOf(plan)), chunk: plan.chunk, at_once: plan.at_once, cap: plan.cap }));
} else if (cmd === "grade") {
  const o = await results(planOf(a), b); writeFileSync(join(b, "results.json"), JSON.stringify(o, null, 1) + "\n");
  for (const [n, m] of Object.entries(o.models)) { console.log(`\n${n}: ${m.learners} learners`); for (const [x, r] of Object.entries(m.arms)) console.log(`  ${x.padEnd(10)} ${r.solved}/${r.of} ${(100 * r.solved / r.of).toFixed(1)}%  ${r.tokensOut} tokens  ${JSON.stringify(r.failures)}`); for (const c of m.comparisons) console.log(`  ${c.what}: ${c.points} points, p = ${c.p}: ${c.verdict}`); }
} else throw new Error("job or grade");
