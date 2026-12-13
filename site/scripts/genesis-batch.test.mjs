import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { discover } from "../src/lib/genesis.ts";
import { synthesize } from "../src/lib/genesis-code.ts";
import { transpile } from "../src/wasm/typeshi_wasm.js";
import { parseProposal, step } from "./genesis-batch.mjs";

const line = "typeshi-genesis-v1=110,150,2,1";
function folders(t) {
  const root = mkdtempSync(join(tmpdir(), "typeshi-volunteer-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const inbox = join(root, "in"), outbox = join(root, "out");
  mkdirSync(inbox);
  return { inbox, outbox, latest: join(outbox, "latest.json") };
}

test("only one canonical numeric proposal on its own line", () => {
  assert.deepEqual(parseProposal("notes\r\n" + line + "\r\nextra"), {
    genome: { law: 110, goal: 150, symbols: 2 }, seed: 1,
  });
  assert.ok(parseProposal("typeshi-genesis-v1=255,0,8,65535"));
  for (const bad of [null, 5, " " + line, line + "\r", line + " ", line + "\n" + line, line + "; false",
    ...["01,0,2,1", "256,1,1,1", "0,256,1,1", "-1,2,1,2", "1,2,3,4", "0,0,8,0", "1,1,1,65536"]
      .map(x => "typeshi-genesis-v1=" + x)]) assert.equal(parseProposal(bad), null);
});

test("default CLI ends after one turn and a local winner seeds the next process", t => {
  const { inbox, outbox, latest } = folders(t);
  writeFileSync(join(inbox, "guest.txt"), line + "\n");
  writeFileSync(join(inbox, "ignore.js"), "throw Error('untrusted')");
  const run = () => {
    execFileSync(process.execPath, [
      "--experimental-strip-types", fileURLToPath(new URL("genesis-batch.mjs", import.meta.url)),
      "--inbox", inbox, "--outbox", outbox,
    ], { timeout: 10000 });
    return JSON.parse(readFileSync(latest, "utf8"));
  };
  const first = run();
  assert.equal(first.github, "off");
  assert.equal(first.trials.length, 2);
  assert.deepEqual(first.tried, [line]);
  assert.equal(first.winner.source, "local");
  const second = run();
  assert.equal(second.generation, 2);
  assert.deepEqual(second.parent, { genome: first.winner.genome, culture: first.winner.culture });
  assert.equal(second.trials.length, 1);
  const expected = discover(first.winner.genome, 2, 6, first.winner.culture).at(-1);
  assert.deepEqual(second.winner.culture, expected.culture);
  assert.equal(second.winner.score, expected.score);
});

test("public data is bounded and reports exclude surrounding text", t => {
  const { inbox, outbox, latest } = folders(t);
  const pulls = Array.from({ length: 40 }, (_, i) => ({
    number: i + 10, body: "private note\n" + line.slice(0, -1) + (i + 1),
  }));
  const report = step(inbox, outbox, pulls);
  const program = synthesize(report.winner);
  assert.equal(readFileSync(join(outbox, "latest.shi"), "utf8"), program.source);
  assert.equal(readFileSync(join(outbox, "latest.lean"), "utf8"), program.proof);
  const result = JSON.parse(transpile(program.source, false));
  assert.equal(result.ok, true);
  assert.equal(readFileSync(join(outbox, "latest.rs"), "utf8"), result.rust);
  assert.equal(report.program.kind, program.kind);
  assert.equal(report.trials.length, 31);
  assert.equal(report.trials[1].pr, 10);
  assert.equal(report.trials[30].pr, 39);
  assert.ok(!readFileSync(latest, "utf8").includes("private note"));
  const unavailable = step(inbox, outbox, null);
  assert.equal(unavailable.generation, 2);
  assert.equal(unavailable.github, "unavailable");
});

test("an invalid checkpoint cannot inject a table or stop progress", t => {
  const { inbox, outbox, latest } = folders(t);
  const first = step(inbox, outbox);
  first.winner.culture.send[0] = 8;
  writeFileSync(latest, JSON.stringify(first));
  assert.equal(step(inbox, outbox).generation, 1);
  writeFileSync(latest, "{");
  assert.equal(step(inbox, outbox).generation, 1);
});

test("constant tasks and duplicate messages cannot displace the evolving culture", t => {
  const { inbox, outbox } = folders(t);
  const trivial = "typeshi-genesis-v1=0,0,1,1";
  for (const name of ["one", "two"]) writeFileSync(join(inbox, name + ".txt"), trivial);
  const report = step(inbox, outbox, [{ number: 1, body: trivial }]);
  assert.equal(report.trials.length, 2);
  assert.equal(report.trials[1].training, report.trials[1].silentTraining);
  assert.equal(report.winner.source, "founder");
  assert.deepEqual(report.tried, [trivial]);
});

test("a local inbox contributes at most thirty new markers per turn", t => {
  const { inbox, outbox } = folders(t);
  for (let i = 0; i < 33; i++) writeFileSync(join(inbox, i + ".txt"), line.slice(0, -1) + (i + 1));
  assert.equal(step(inbox, outbox).trials.length, 31);
  const second = step(inbox, outbox);
  assert.equal(second.trials.length, 4);
  assert.equal(new Set(second.tried).size, 33);
});
