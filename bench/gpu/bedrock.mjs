#!/usr/bin/env node
// Open models on Amazon Bedrock as learners. The same prompts and grader as the GPU run, and an experiment of its own.
//   node bench/gpu/bedrock.mjs job <model name> <file>   the job bedrock.py runs, for the stage in bedrock.json
//   node bench/gpu/bedrock.mjs grade <stage> <folder>    grade saved answers in the box, write results.json beside them
//   node bench/gpu/bedrock.mjs freeze                    hash everything the full run's score depends on, once
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HERE, job, results, saved, seedsOf, sha } from "./lib.mjs";

const B = JSON.parse(readFileSync(join(HERE, "bedrock.json"), "utf8")), [cmd, a, b] = process.argv.slice(2);
const COMPARE = [["g1b", "v0"], ["g1b", "notes"], ["g1b", "scrambled"], ["g1b", "ts"], ["v0", "ts"], ["notes", "v0"]];
const planOf = (stage) => { const s = B.stages[stage]; if (!s) throw new Error(`no stage ${stage}`); return { name: `bedrock-${stage}`, ...s, models: B.models, compare: COMPARE.filter((c) => c.every((x) => s.arms.includes(x))) }; };
/**
 * One answer is one program, so a program without its code fence is still read. In the pilot one model left the fence out of 44
 * of 48 answers in one language and 5 of 48 in another: refusing them would grade the layout and not the program.
 * The rule is the same in every arm: the block asked for; or else the only block there is; or else, with no fence at all, all that follows the name.
 */
export function read(id, raw) {
  const t = raw.replace(/\r/g, ""), wrap = (p) => `### ${id}\n\`\`\`\n${p}\n\`\`\``;
  if (new RegExp(`^#+ *\`?${id}\`?[^\\n]*\\n+\`\`\`[^\\n]*\\n[\\s\\S]*?\\n?\`\`\``, "m").test(t)) return raw;
  const blocks = [...t.matchAll(/^```[^\n]*\n([\s\S]*?)\n```/gm)];
  if (blocks.length === 1) return wrap(blocks[0][1]);
  if (/^```/m.test(t)) return raw;
  const named = t.match(new RegExp(`^#+ *\`?${id}\`?[^\\n]*\\n([\\s\\S]*)$`, "m"));
  return named ? wrap(named[1].trimEnd()) : raw;
}
/** A copy of the saved answers as `read` reads them. The saved ones are never changed. */
function readable(dir) {
  const to = mkdtempSync(join(tmpdir(), "readable-"));
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".jsonl.gz"))) {
    const [head, ...rows] = gunzipSync(readFileSync(join(dir, f))).toString("utf8").trimEnd().split("\n");
    writeFileSync(join(to, f), gzipSync([head, ...rows.map((l) => { const r = JSON.parse(l); return JSON.stringify({ ...r, text: read(r.prompt.split("/")[1], r.text) }); })].join("\n") + "\n"));
  }
  return to;
}
const FILES = ["bedrock.py", "bedrock.mjs", "lib.mjs", "worker.mjs", "protocol.json"];
const hashes = () => { const { stage, frozen, ...rules } = B; return { rules: sha(JSON.stringify(rules)), prompts: sha(JSON.stringify(job(planOf("full"), B.models[0], []).prompts)), files: Object.fromEntries(FILES.map((f) => [f, sha(readFileSync(join(HERE, f)))])) }; };
/** What the full run depends on that is no longer as frozen. */
export function drifted() {
  if (!B.frozen) return ["bedrock.json is not frozen"];
  const now = hashes();
  return [...["rules", "prompts"].filter((k) => now[k] !== B.frozen[k]), ...FILES.filter((f) => now.files[f] !== B.frozen.files[f])];
}
/** Answers the reading rule changed, per arm: how much of a score rests on it. */
function reread(plan, dir) {
  const out = {};
  for (const m of plan.models) for (const l of saved(dir, m, job(plan, m, []).sha).learners.values()) for (const [p, r] of Object.entries(l)) { const [arm, id] = p.split("/"); (out[m.name] ??= Object.fromEntries(plan.arms.map((x) => [x, 0])))[arm] += read(id, r.text) !== r.text; }
  return out;
}
async function main() {
  if (cmd === "job") {
    if (B.stage === "full" && drifted().length) throw new Error(`changed after the freeze: ${drifted().join(", ")}`);
    const plan = planOf(B.stage), model = B.models.find((m) => m.name === a); if (!model) throw new Error(`no model ${a}`);
    const have = saved(join(HERE, "runs", plan.name), model, job(plan, model, []).sha).learners; // a run cut short goes on with the learners it lacks
    writeFileSync(b, JSON.stringify({ ...job(plan, model, seedsOf(plan).filter((s) => !have.has(s))), seconds: 9600, chunk: plan.chunk, at_once: plan.at_once, cap: plan.cap[a] ?? plan.cap }));
  } else if (cmd === "grade") {
    const plan = planOf(a), at = readable(b), o = { ...(await results(plan, at)), protocol: B.protocol, reread: reread(plan, b) };
    rmSync(at, { recursive: true, force: true }); writeFileSync(join(b, "results.json"), JSON.stringify(o, null, 1) + "\n");
    for (const [n, m] of Object.entries(o.models)) {
      console.log(`\n${n}: ${m.learners} learners`);
      for (const [x, r] of Object.entries(m.arms)) console.log(`  ${x.padEnd(10)} ${r.solved}/${r.of} ${((100 * r.solved) / r.of).toFixed(1)}%  ${r.tokensOut} tokens  ${JSON.stringify(r.failures)}, read by the rule: ${o.reread[n][x]}`);
      for (const c of m.comparisons) console.log(`  ${c.what}: ${c.points} points, p = ${c.p}: ${c.verdict}`);
    }
    for (const c of o.claims) console.log(`${c.what}, over the models: ${c.verdict}`);
  } else if (cmd === "freeze") {
    if (B.frozen) throw new Error("frozen already");
    writeFileSync(join(HERE, "bedrock.json"), JSON.stringify({ ...B, frozen: hashes() }, null, 2) + "\n");
  } else throw new Error("job, grade or freeze");
}
if (process.argv[1] === new URL(import.meta.url).pathname) await main();
