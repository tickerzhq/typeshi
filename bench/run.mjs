#!/usr/bin/env node
// bench/run.mjs <suite> [--live] [--budget <usd>] [--model <id>]
// Offline suites (exploits, speed, targets, tools, roundtrip) run for real with no key.
// Model suites (fixrate, evolve) run dry unless --live and a key are present.
import { saveRun } from "./lib/common.mjs";
import * as offline from "./suites/offline.mjs";

const [suite, ...rest] = process.argv.slice(2);
const flag = (n, d) => { const i = rest.indexOf(n); return i < 0 ? d : (rest[i + 1]?.startsWith("--") || rest[i + 1] === undefined ? true : rest[i + 1]); };
const opts = { live: rest.includes("--live"), budgetUsd: Number(flag("--budget", 1)), model: flag("--model", undefined) };

const table = {
  exploits: () => offline.exploits(),
  speed: () => offline.speed(),
  targets: () => offline.targets(),
  tools: () => offline.tools(),
  roundtrip: async () => (await import("./evolve/roundtrip.mjs")).roundtripSuite(),
  fixrate: async () => (await import("./suites/fixrate.mjs")).fixrate(opts),
  evolve: async () => (await import("./evolve/evolve.mjs")).evolve(opts),
  verify: async () => (await import("./suites/verify.mjs")).verifySuite(opts),
};

if (!table[suite]) { console.error(`usage: node bench/run.mjs <${Object.keys(table).join("|")}> [--live] [--budget usd] [--model id]`); process.exit(2); }
const body = await table[suite]();
const { file, rec } = saveRun(suite, body);
console.log(JSON.stringify({ suite, mode: rec.mode ?? body.mode, commit: rec.commit.slice(0, 7), dirty: rec.dirty, file: file.split("/bench/")[1], summary: body.summary ?? null }, null, 2));
