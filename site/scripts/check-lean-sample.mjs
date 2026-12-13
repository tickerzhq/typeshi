import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initSync, lean_replay } from "../src/wasm/typeshi_wasm.js";
import { train, encode, decode, TRAIN } from "../src/lib/signals.ts";
import { learnTranslation, selectMessages, shuffledTraining } from "../src/lib/translate.ts";
import { signalProof } from "../src/lib/signal-proof.ts";
import { octoberProof } from "./recount-proof.mjs";

const wasm = readFileSync(new URL("../public/typeshi.wasm", import.meta.url));
const source = readFileSync(new URL("../fixtures/lean/perm.shi", import.meta.url), "utf8");
const csv = readFileSync(new URL("../fixtures/lean/perm.csv", import.meta.url), "utf8");
initSync({ module: wasm });

const result = JSON.parse(lean_replay(source, csv, "2026-12-05", "2026-12-08"));
assert.equal(result.ok, true, result.error);
assert.equal(result.ticker, "PERM");
assert.equal(result.source_hash, createHash("sha256").update(csv).digest("hex"));
assert.deepEqual(result.readings, [
  { period: "2026-12-05", value: "9" },
  { period: "2026-12-07", value: "23" },
]);

const lean = process.env.TYPESHI_LEAN;
assert(lean, "TYPESHI_LEAN must point to the pinned Lean executable");
const dir = mkdtempSync(join(tmpdir(), "typeshi-lean-sample-"));
try {
  const proof = join(dir, "Replay.lean");
  writeFileSync(proof, result.proof);
  execFileSync(lean, [proof], { stdio: "inherit", timeout: 30_000 });
  console.log("Lean checked both readings in the proof emitted by the browser compiler");

  // The site job regenerates this file from the declarations and checks byte equality.
  const web = readFileSync(new URL("../public/site.lean", import.meta.url), "utf8");
  const paths = join(dir, "Site.lean");
  writeFileSync(paths, web);
  execFileSync(lean, [paths], { stdio: "inherit", timeout: 60_000 });
  console.log("Lean checked path uniqueness and internal navigation in the generated route table");

  const month = join(dir, "October.lean");
  const archived = readFileSync(new URL("../public/recount/october.lean", import.meta.url), "utf8");
  assert.equal(archived, octoberProof());
  writeFileSync(month, archived);
  execFileSync(lean, [month], { stdio: "inherit", timeout: 90_000 });
  console.log("Lean checked all 56 archived readings against 1,292 supplied filing dates");

  const a = train(1), b = train(2);
  const bytes = Array.from({ length: 256 }, (_, x) => x);
  const pool = shuffledTraining(TRAIN, 1);
  const chosen = selectMessages(pool.map(x => encode(a.sender, x)), 4).map(i => pool[i]);
  const translate = learnTranslation(chosen.map(x => [encode(a.sender, x), encode(b.sender, x)]));
  const source = signalProof(bytes.map(x => encode(a.sender, x)), bytes.map(translate), bytes.map(x => decode(b.receiver, x)));
  const signals = join(dir, "Signals.lean");
  writeFileSync(signals, source);
  execFileSync(lean, [signals], { stdio: "inherit", timeout: 30_000 });
  console.log("Lean checked the learned translation from seeds 1 and 2 across every eight-bit input");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
