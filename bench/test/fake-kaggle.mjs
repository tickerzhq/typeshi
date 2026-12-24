#!/usr/bin/env node
// Stands in for Kaggle's command line tool: takes a pushed kernel, "runs" it at once and serves its output. Answers half the learners at a time.
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { join } from "node:path";
const [a, b, ...rest] = process.argv.slice(2), at = process.env.FAKE_KAGGLE, opt = (k) => rest[rest.indexOf(k) + 1], out = join(at, "out");
const log = (x) => writeFileSync(join(at, "log"), x + "\n", { flag: "a" });
if (a === "config") console.log("- username: someone\n- auth_method: ACCESS_TOKEN");
else if (b === "status") { if (!existsSync(out)) { console.error("404 Client Error: Not Found"); process.exit(1); } console.log(`${rest[0]} has status "KernelWorkerStatus.COMPLETE"`); }
else if (b === "output") { for (const f of readdirSync(out)) copyFileSync(join(out, f), join(opt("-p"), f)); }
else if (b === "push") {
  const meta = JSON.parse(readFileSync(join(opt("-p"), "kernel-metadata.json"), "utf8")), main = readFileSync(join(opt("-p"), meta.code_file), "utf8");
  const job = JSON.parse(gunzipSync(Buffer.from(main.match(/^LEARN, JOB = "[^"]*", "([^"]*)"$/m)[1], "base64")));
  log(`push private=${meta.is_private} ${meta.machine_shape} ${job.seeds.join(",")}`);
  const seeds = job.seeds.slice(0, Math.ceil(job.seeds.length / 2));
  const lines = [{ job: job.sha, model: job.model.id, revision: job.model.revision }, ...seeds.flatMap((seed) => job.prompts.map((p) => ({ prompt: p.id, seed, text: "", tokens_in: 1, tokens_out: 1, finish: "stop" })))];
  mkdirSync(out, { recursive: true }); writeFileSync(join(out, `${job.model.name}-${String(seeds[0]).padStart(4, "0")}.jsonl.gz`), gzipSync(lines.map((l) => JSON.stringify(l)).join("\n") + "\n"));
  console.log("Kernel version 1 successfully pushed.  Please check progress at https://example.com");
}
