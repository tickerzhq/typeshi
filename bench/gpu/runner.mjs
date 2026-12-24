#!/usr/bin/env node
// A small test of GitHub's own runners as learners' machines: how fast they are, and whether models that fit on them solve anything.
// It is a pilot on practice tasks. It is not the frozen run, and nothing it says is a result about the languages.
//   node bench/gpu/runner.mjs <model name> <out folder>
import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { SOLVE, WORK, job, results, seedsOf } from "./lib.mjs";
import { script } from "./run.mjs";

const { SETS } = await import(join(SOLVE, "lib.mjs"));
const MODELS = [
  { name: "qwen25-coder-15b", id: "Qwen/Qwen2.5-Coder-1.5B-Instruct", revision: "2e1fd397ee46e1388853d2af2c993145b0f1098a" },
  { name: "granite-41-3b", id: "ibm-granite/granite-4.1-3b", revision: "c0650403e44e78ec0262dab1c90914c65b196c4e" },
  { name: "qwen25-coder-7b-awq", id: "Qwen/Qwen2.5-Coder-7B-Instruct-AWQ", revision: "8e8ed243bbe6f9a5aff549a0924562fc719b2b8a" },
];
const [name, folder] = process.argv.slice(2), model = MODELS.find((m) => m.name === name);
if (!model || !folder) throw new Error(`give a model (${MODELS.map((m) => m.name).join(", ")}) and an out folder`);
// Every other practice task. Two learners, saved one at a time, so a job stopped by its time limit still has one.
const plan = { name: "runner", set: SETS.pilot.map((t) => t.id).filter((_, i) => i % 2 === 0), arms: ["ts", "v0", "g1b"], learners: 2, sampling: { max_tokens: 2048 }, engine: { chunk: 1, seconds: 2400 }, models: [model] };
const out = resolve(folder), file = join(WORK, "runner.py");
mkdirSync(WORK, { recursive: true }); mkdirSync(out, { recursive: true });
writeFileSync(file, script(job(plan, model, seedsOf(plan))));
const r = spawnSync("python3", [file], { stdio: "inherit", env: { ...process.env, TYPESHI_DEVICE: "cpu", TYPESHI_OUT: out, TYPESHI_WORK: join(WORK, "cpu") } });
if (r.status !== 0) throw new Error("the run failed");
const text = JSON.stringify(await results(plan, out), null, 1);
writeFileSync(join(out, "results.json"), text + "\n"); console.log(text);
