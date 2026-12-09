// Shared helpers for every bench script: running tools, provenance, saving runs.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const BENCH = join(ROOT, "bench");

/** Run a command, return { ok, code, out, err, ms }. Never throws. */
export function sh(cmd, args = [], opts = {}) {
  const t = process.hrtime.bigint();
  const r = spawnSync(cmd, args, { cwd: opts.cwd ?? ROOT, encoding: "utf8", timeout: opts.timeout ?? 120000, input: opts.input, maxBuffer: 64 << 20 });
  const ms = Number(process.hrtime.bigint() - t) / 1e6;
  return { ok: r.status === 0, code: r.status, out: r.stdout ?? "", err: r.stderr ?? "", ms, missing: r.error?.code === "ENOENT" };
}

/** The typeshi binary: $TYPESHI_BIN, then target/release, then target/debug. */
export function typeshiBin() {
  for (const p of [process.env.TYPESHI_BIN, join(ROOT, "target/release/typeshi"), join(ROOT, "target/debug/typeshi")]) {
    if (p && existsSync(p)) return p;
  }
  throw new Error("no typeshi binary: run `cargo build --release` first");
}

/** Where and when a number was made. `dirty` runs are never published. */
export function provenance() {
  const head = sh("git", ["rev-parse", "HEAD"]);
  const status = sh("git", ["status", "--porcelain", "--", ".", ":(exclude)bench/results", ":(exclude)bench/generations", ":(exclude)site/src/app/scoreboard"]);
  return { date: new Date().toISOString(), commit: head.out.trim(), dirty: status.out.trim() !== "", node: process.version };
}

/** Lexical tokens: words and single symbols. A stable, tool-free proxy; live runs record real model tokens too. */
export const lexTokens = (s) => (s.match(/\w+|[^\s\w]/g) ?? []).length;

export function saveRun(suite, body) {
  mkdirSync(join(BENCH, "results"), { recursive: true });
  const rec = { suite, ...provenance(), ...body };
  const file = join(BENCH, "results", `${suite}-${rec.date.replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify(rec, null, 2) + "\n");
  return { file, rec };
}

export function loadRuns() {
  const dir = join(BENCH, "results");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
}

export const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
export const walk = (dir, ext) => readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith(ext)).map((f) => join(dir, String(f))).sort();
