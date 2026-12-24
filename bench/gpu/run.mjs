#!/usr/bin/env node
// Open models learn bench/solve's languages on free GPUs. The learners write; everything is graded here, in a box.
//   node bench/gpu/run.mjs cpu [--save]        the whole pipe on this machine, a 0.5B model on a few tasks
//   node bench/gpu/run.mjs kaggle              the first GPU run: package, push, wait, fetch, grade. Run it again to resume
//   node bench/gpu/run.mjs grade cpu|first [--write]   grade the saved answers again, against results.json
//   node bench/gpu/run.mjs power               the smallest gain the first run finds
//   node bench/gpu/run.mjs freeze              hash everything the score depends on, once
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { HERE, WORK, P, sha, job, saved, seedsOf, results, power } from "./lib.mjs";

const PLANS = { cpu: { name: "cpu", ...P.cpu }, first: { name: "first", ...P.first } };
const dirOf = (plan) => plan.dir ?? join(HERE, "runs", plan.name);
const FILES = ["learn.py", "kernel.py", "worker.mjs", "lib.mjs", "run.mjs"];
const promptHash = (plan) => sha(JSON.stringify(job(plan, plan.models[0], []).prompts));
/** What no longer is as it was frozen. */
export function drifted() {
  if (!P.frozen) return ["protocol.json is not frozen"];
  const { frozen, ...rest } = P, bad = FILES.filter((f) => sha(readFileSync(join(HERE, f))) !== frozen.files[f]);
  if (sha(JSON.stringify(rest)) !== frozen.rules) bad.push("protocol.json");
  if (promptHash(PLANS.first) !== frozen.prompts) bad.push("the prompts");
  return bad;
}
/** The one file that runs, on Kaggle and here. */
export function script(j) {
  const pack = (s) => gzipSync(s, { level: 9 }).toString("base64");
  return readFileSync(join(HERE, "kernel.py"), "utf8").replace("@@LEARN@@", () => pack(readFileSync(join(HERE, "learn.py")))).replace("@@JOB@@", () => pack(JSON.stringify(j)));
}
const missing = (plan, model) => { const have = saved(dirOf(plan), model, job(plan, model, []).sha).learners; return seedsOf(plan).filter((s) => !have.has(s)); };
/** Copies new answer files into the run's folder, after checking that they answer this job. Never over an old one. */
function keep(plan, model, from) {
  saved(from, model, job(plan, model, []).sha);
  mkdirSync(dirOf(plan), { recursive: true });
  for (const f of readdirSync(from).filter((f) => f.startsWith(`${model.name}-`) && f.endsWith(".jsonl.gz"))) if (!existsSync(join(dirOf(plan), f))) copyFileSync(join(from, f), join(dirOf(plan), f));
}

function onCpu(plan) {
  for (const model of plan.models) {
    const seeds = missing(plan, model); if (!seeds.length) continue;
    const out = mkdtempSync(join(tmpdir(), "learners-")), file = join(WORK, "cpu.py");
    mkdirSync(WORK, { recursive: true }); writeFileSync(file, script(job(plan, model, seeds)));
    const r = spawnSync("python3", [file], { stdio: "inherit", env: { ...process.env, TYPESHI_DEVICE: "cpu", TYPESHI_OUT: out, TYPESHI_WORK: join(WORK, "cpu") } });
    if (r.status !== 0) throw new Error("the CPU run failed");
    keep(plan, model, out); rmSync(out, { recursive: true, force: true });
  }
}

/** Kaggle's own command line tool. It reads the token itself; this file never does. */
const cli = () => (process.env.KAGGLE_CLI ? [process.env.KAGGLE_CLI] : ["uvx", "--from", "kaggle==2.2.6", "kaggle"]);
function kaggle(...args) {
  const [tool, ...first] = cli(), r = spawnSync(tool, [...first, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.error) throw new Error(`Kaggle's command line tool did not start (it needs uv): ${r.error.message}`);
  return { ok: r.status === 0, text: `${r.stdout}${r.stderr}`.trim() };
}
const sleep = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const every = () => Number(process.env.KAGGLE_POLL_SECONDS ?? 60);
export const hasToken = (env = process.env) => Boolean(env.KAGGLE_API_TOKEN || (env.KAGGLE_USERNAME && env.KAGGLE_KEY) || ["access_token", "kaggle.json"].some((f) => existsSync(join(env.KAGGLE_CONFIG_DIR || join(homedir(), ".kaggle"), f))));

/** Waits for a kernel to stop: complete, failed, or none if there is no such kernel. One just pushed may take a moment to show. */
async function settled(kernel, pushed = false) {
  for (let lost = 0; ; await sleep(every())) {
    const s = kaggle("kernels", "status", kernel), word = s.text.match(/has status "([^"]*)"/)?.[1].toLowerCase();
    if (!word) { if (!pushed && /40[34]|not found|denied|permission/i.test(s.text)) return "none"; if (++lost > 10) throw new Error(`Kaggle does not say how ${kernel} is doing: ${s.text.slice(-300)}`); continue; }
    lost = 0;
    if (/complete/.test(word)) return "complete";
    if (/error|cancel/.test(word)) return "failed";
    console.log(`${new Date().toISOString().slice(11, 16)}  ${kernel}: ${word}`);
  }
}
export async function onKaggle(plan) {
  if (!hasToken()) throw new Error("no Kaggle token: set KAGGLE_API_TOKEN, or save the token as ~/.kaggle/access_token");
  const user = kaggle("config", "view").text.match(/username: (\S+)/)?.[1];
  if (!user || user === "None") throw new Error("Kaggle did not accept the token");
  for (const model of plan.models) {
    const kernel = `${user}/typeshi-${model.name}`, sum = job(plan, model, []).sha;
    const fetch = (kernel) => {
      const at = mkdtempSync(join(tmpdir(), "kaggle-"));
      const r = kaggle("kernels", "output", kernel, "-p", at, "-o", "--file-pattern", "\\.jsonl\\.gz$");
      if (!r.ok) throw new Error(`the output of ${kernel} did not arrive: ${r.text.slice(-300)}`);
      keep(plan, model, at); rmSync(at, { recursive: true, force: true });
    };
    let left = missing(plan, model); if (!left.length) continue;
    // A run started earlier, by this command or a stopped one, is waited for and fetched, never started twice.
    // An older protocol's kernel under the same name is refused by its job hash, and pushed over.
    if ((await settled(kernel)) !== "none") { try { fetch(kernel); } catch (e) { if (!/answers another job|did not arrive/.test(e.message)) throw e; } left = missing(plan, model); }
    while (left.length) {
      const at = mkdtempSync(join(tmpdir(), "kernel-"));
      writeFileSync(join(at, "main.py"), script(job(plan, model, left)));
      writeFileSync(join(at, "kernel-metadata.json"), JSON.stringify({ id: kernel, title: `typeshi ${model.name}`, code_file: "main.py", language: "python", kernel_type: "script", is_private: "true", enable_gpu: "true", enable_internet: "true", machine_shape: "NvidiaTeslaT4", dataset_sources: [], competition_sources: [], kernel_sources: [], model_sources: [] }));
      const r = kaggle("kernels", "push", "-p", at, "--accelerator", "NvidiaTeslaT4", "-t", String(P.engine.seconds + 3600));
      rmSync(at, { recursive: true, force: true });
      if (!r.ok || !/version \d+ successfully pushed/.test(r.text)) throw new Error(`Kaggle did not take ${kernel}: ${r.text.slice(-500)}`);
      console.log(`${kernel}: ${left.length} learners to go, job ${sum.slice(0, 12)}`);
      await sleep(Math.min(every(), 20));
      const version = `${kernel}/${r.text.match(/version (\d+)/)[1]}`, state = await settled(version, true); // not an older version of it
      fetch(version);
      const now = missing(plan, model);
      if (now.length === left.length) throw new Error(`${kernel} ${state} and gave no learner. Its log: ${kaggle("kernels", "logs", kernel).text.slice(-2000)}`);
      left = now;
    }
  }
}

function table(o) {
  for (const [n, m] of Object.entries(o.models)) {
    console.log(`\n${n}: ${m.learners} learners an arm, ${m.engine} on ${m.device}, ${m.dtype}`);
    for (const [a, r] of Object.entries(m.arms)) console.log(`  ${a.padEnd(10)} ${r.solved}/${r.of} solved (${((100 * r.solved) / r.of).toFixed(1)}%), ${r.cutOff} cut off, ${r.tokensOut} tokens, not solved: ${JSON.stringify(r.failures)}`);
    for (const c of m.comparisons) console.log(`  ${c.what}: ${c.points > 0 ? "+" : ""}${c.points} points, p = ${c.p}: ${c.verdict}`);
  }
  for (const c of o.claims) console.log(`${c.what}, over the models: ${c.verdict}`);
}
async function graded(plan, write) {
  const o = await results(plan, dirOf(plan)), text = JSON.stringify(o, null, 1) + "\n", file = join(dirOf(plan), "results.json");
  table(o);
  if (write) writeFileSync(file, text);
  else if (!existsSync(file) || text !== readFileSync(file, "utf8")) { console.error("results.json is not what the raw answers give"); process.exitCode = 1; } else console.log("\nevery raw answer graded again: the same results");
}

async function main([cmd, a, b]) {
  if (cmd === "cpu") { // always asks the model again; --save keeps the answers in runs/cpu, which must be empty
    const plan = a === "--save" ? PLANS.cpu : { ...PLANS.cpu, dir: join(WORK, "cpu-run") };
    if (a !== "--save") rmSync(plan.dir, { recursive: true, force: true });
    onCpu(plan); return graded(plan, true);
  }
  if (cmd === "power") { for (const base of [0.05, 0.1, 0.2, 0.35, 0.5]) console.log(`base ${base}:`, [0.03, 0.05, 0.08, 0.1, 0.12, 0.15].map((gain) => `+${Math.round(gain * 100)} points ${Math.round(100 * power({ tasks: P.first.set === "held" ? 24 : P.first.set.length, learners: P.first.learners, base, gain }))}%`).join(", ")); return; }
  if (cmd === "freeze") {
    if (P.frozen) throw new Error("frozen already");
    return writeFileSync(join(HERE, "protocol.json"), JSON.stringify({ ...P, frozen: { rules: sha(JSON.stringify(P)), prompts: promptHash(PLANS.first), files: Object.fromEntries(FILES.map((f) => [f, sha(readFileSync(join(HERE, f)))])) } }, null, 2) + "\n");
  }
  if (cmd === "grade" && PLANS[a]) return graded(PLANS[a], b === "--write");
  if (cmd !== "kaggle") throw new Error("cpu, kaggle, grade cpu|first, power or freeze");
  const d = drifted(); if (d.length) throw new Error(`changed after the protocol was frozen: ${d.join(", ")}`);
  await onKaggle(PLANS.first); return graded(PLANS.first, true);
}
if (process.argv[1] === new URL(import.meta.url).pathname) await main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
