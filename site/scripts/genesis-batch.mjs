// Local volunteer runner. One turn, no network by default. Add --watch to
// continue, --public to also look for numeric proposals on GitHub.
// node --experimental-strip-types site/scripts/genesis-batch.mjs --inbox ./in --outbox ./out
import { mkdirSync, opendirSync, lstatSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { discover } from "../src/lib/genesis.ts";
import { synthesize } from "../src/lib/genesis-code.ts";
import { initSync, transpile } from "../src/wasm/typeshi_wasm.js";

const prefix = "typeshi-genesis-v1=";
const root = join(homedir(), ".typeshi", "genesis");
const founder = { law: 110, goal: 150, symbols: 2 };
const byte = n => Number.isInteger(n) && n >= 0 && n <= 255;
const valid = g => byte(g?.law) && byte(g?.goal) && [1, 2, 4, 8].includes(g.symbols);
const marker = ({ genome: g, seed }) => prefix + [g.law, g.goal, g.symbols, seed].join(",");

export function parseProposal(body) {
  if (typeof body !== "string" || body.length > 65536) return null;
  const lines = body.split(/\r?\n/).filter(line => line.includes(prefix));
  if (lines.length !== 1) return null;
  const match = /^typeshi-genesis-v1=(\d{1,3}),(\d{1,3}),([1248]),(\d{1,5})$/.exec(lines[0]);
  if (!match) return null;
  const [, law, goal, symbols, seed] = match.map(Number);
  const proposal = { genome: { law, goal, symbols }, seed };
  return valid(proposal.genome) && seed > 0 && seed <= 65535 && lines[0] === marker(proposal) ? proposal : null;
}

function smallFile(path, limit) {
  try {
    const info = lstatSync(path);
    if (info.isFile() && info.size <= limit) return readFileSync(path, "utf8");
  } catch { /* Missing or incomplete file. Try again on the next turn. */ }
  return null;
}

// Resume only bounded tables and canonical decimal proposals. Never
// propagate fields copied straight from a checkpoint or an external actor.
function restore(path) {
  try {
    const saved = JSON.parse(smallFile(path, 131072));
    const { generation, winner: { genome: g, culture: c }, tried } = saved;
    if (saved.version !== 1 || !Number.isSafeInteger(generation) || generation < 1 || generation > 0xffffffff ||
        !valid(g) || !Array.isArray(c.send) || c.send.length !== 8 || !c.send.every(x => byte(x) && x < g.symbols) ||
        !Array.isArray(c.read) || c.read.length !== g.symbols * 8 || !c.read.every(x => x === 0 || x === 1) ||
        !Array.isArray(tried) || tried.length > 256 ||
        !tried.every(x => typeof x === "string" && !/[\r\n]/.test(x) && parseProposal(x))) return null;
    const genome = { law: g.law, goal: g.goal, symbols: g.symbols };
    return { generation, genome, culture: { send: c.send, read: c.read }, tried };
  } catch {
    return null;
  }
}

async function publicPulls() {
  try {
    const url = "https://api.github.com/repos/tickerzhq/typeshi/pulls?state=open&per_page=30&sort=created&direction=desc";
    const res = await fetch(url, {
      credentials: "omit", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Accept: "application/vnd.github+json", "User-Agent": "typeshi-genesis" },
    });
    const rows = res.ok ? await res.json() : null;
    return Array.isArray(rows) ? rows.slice(0, 30) : null;
  } catch {
    return null;
  }
}

function evaluate(proposal, rounds, culture) {
  const { genome, seed } = proposal;
  const eras = discover(genome, seed, rounds, culture);
  const last = eras.at(-1);
  const { initial, final, unseen, silent, training, silentTraining, score } = last;
  const url = "https://typeshi.tickerz.com/genesis?" + new URLSearchParams({ ...genome, seed });
  return {
    trial: { ...proposal, marker: marker(proposal), rounds, startUrl: url, result: last.genome,
      initial, final, unseen, silent, training, silentTraining, score },
    era: last,
  };
}

function publish(path, content) {
  const pending = path + "." + process.pid + ".tmp";
  writeFileSync(pending, content, { flag: "wx" });
  renameSync(pending, path);
}

export function step(inbox, outbox, pulls = undefined) {
  mkdirSync(inbox, { recursive: true });
  mkdirSync(outbox, { recursive: true });
  const path = join(outbox, "latest.json");
  const parent = restore(path);
  const generation = (parent?.generation ?? 0) + 1;
  const tried = new Set(parent?.tried ?? []);
  const proposals = [{
    source: parent ? "inherited" : "founder",
    genome: parent?.genome ?? founder, seed: (generation - 1) % 65535 + 1,
  }];
  function add(body, source, pr) {
    const proposal = parseProposal(body);
    if (!proposal || tried.has(marker(proposal))) return;
    if (source === "local" && body.replace(/\r?\n$/, "") !== marker(proposal)) return;
    tried.add(marker(proposal));
    proposals.push({ source, ...proposal, ...(pr ? { pr } : {}) });
  }
  const dir = opendirSync(inbox);
  try {
    for (let n = 0; n < 1024 && proposals.length <= 30; n++) {
      const file = dir.readSync();
      if (!file) break;
      if (file.isFile() && file.name.endsWith(".txt")) add(smallFile(join(inbox, file.name), 128), "local");
    }
  } finally { dir.closeSync(); }
  for (const row of (pulls ?? []).slice(0, 30)) {
    if (Number.isSafeInteger(row?.number) && row.number > 0) add(row.body, "github", row.number);
  }

  // Fresh proposals compete on the exact world submitted. The incumbent
  // first gets a short evolutionary run. Guests must improve on a silent
  // receiver on training rows. Never select by held-out scores.
  const results = proposals.map((p, i) => i ? evaluate(p, 1) : evaluate(p, 6, parent?.culture));
  const best = results.reduce((a, b) =>
    b.trial.training > b.trial.silentTraining && b.trial.score > a.trial.score ? b : a);
  const { source, proof, kind, bytes, baseline } = synthesize(best.era);
  initSync({ module: readFileSync(new URL("../public/typeshi.wasm", import.meta.url)) });
  const compiled = JSON.parse(transpile(source, false));
  if (!compiled.ok) throw new Error("Generated program failed the typeshi compiler checks");
  // Only the built-in compiler reads generated code. Never run the outputs.
  publish(join(outbox, "latest.shi"), source);
  publish(join(outbox, "latest.lean"), proof);
  publish(join(outbox, "latest.rs"), compiled.rust);
  const report = {
    version: 1, generation, parent: parent ? { genome: parent.genome, culture: parent.culture } : null,
    github: pulls === undefined ? "off" : pulls === null ? "unavailable" : "ok",
    trials: results.map(r => r.trial),
    winner: { ...best.trial, genome: best.trial.result, culture: best.era.culture },
    program: { kind, bytes, baseline },
    tried: [...tried].slice(-256),
  };
  publish(path, JSON.stringify(report) + "\n");
  return report;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: {
    watch: { type: "boolean" }, public: { type: "boolean" },
    inbox: { type: "string", default: join(root, "inbox") },
    outbox: { type: "string", default: join(root, "outbox") },
    interval: { type: "string", default: "60" },
  } });
  const seconds = Number(values.interval);
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 86400) throw new RangeError("Interval must be 1–86400 seconds");
  let nextFetch = 0;
  do {
    const poll = values.public && Date.now() >= nextFetch;
    const pulls = poll ? await publicPulls() : undefined;
    if (poll) nextFetch = Date.now() + 900000;
    const { generation, github, trials, winner } = step(values.inbox, values.outbox, pulls);
    console.log(JSON.stringify({ generation, github, count: trials.length, winner, file: join(values.outbox, "latest.json") }));
    if (values.watch) await sleep(1000 * seconds);
  } while (values.watch);
}
