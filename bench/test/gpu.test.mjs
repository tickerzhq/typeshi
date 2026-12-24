// The open-model learners' grading path, with no model and no GPU.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { P, SOLVE, box, grade, job, prompt, results, saved, seedsOf } from "../gpu/lib.mjs";
import { drifted, hasToken, onKaggle, script } from "../gpu/run.mjs";

const { blocks } = await import(join(SOLVE, "lib.mjs"));
const lessons = (f) => blocks(readFileSync(join(SOLVE, f), "utf8"));
const answer = (id, body) => ({ [id]: `### ${id}\n\`\`\`\n${body}\n\`\`\`` });

test("the first GPU run is frozen, and nothing it depends on has changed", () => assert.deepEqual(drifted(), []));

test("right programs pass in both languages, and an answer to another task does not count", async () => {
  const ts = lessons("lessons.ts.md"), core = lessons("lessons.core.md");
  const [a, b] = await grade("ts", ["podium", "gate"], [{ ...answer("podium", ts.podium), ...answer("gate", ts.gate) }, { gate: answer("podium", ts.podium).podium }]);
  assert.deepEqual([a.podium.solved, a.gate.solved, b.podium.why, b.gate.why], [true, true, "no answer", "no answer"]);
  const [c] = await grade("v0", ["podium"], [answer("podium", core.podium)]);
  assert.equal(c.podium.solved, true);
});

test("model code meets a timeout, no network, no host files, and cannot take its neighbours down", async () => {
  const ts = lessons("lessons.ts.md"), mark = "/tmp/typeshi-escaped"; // the program below names it
  const out = 'const p = solve.constructor.constructor("return process")();';
  const [loop, disk, net, memory] = await grade("ts", ["podium", "gate"], [
    "function solve(x) { for (;;); }",
    `function solve(x) { ${out} p.getBuiltinModule("fs").writeFileSync("/tmp/typeshi-escaped", "x"); return []; }`,
    `function solve(x) { ${out} return p.getBuiltinModule("child_process").execSync("id").toString(); }`,
    "function solve(x) { const a = []; for (;;) a.push(new Array(1e6).fill(1.5)); }",
  ].map((code) => ({ ...answer("podium", code), ...answer("gate", ts.gate) })));
  for (const r of [loop, disk, net, memory]) { assert.equal(r.podium.solved, false); assert.equal(r.gate.solved, true); }
  assert.throws(() => readFileSync(mark));
});

test("code that gets out of node's vm is still in the box", () => {
  const mark = join(tmpdir(), `boxed-${process.pid}`), home = new URL("../../AGENTS.md", import.meta.url).pathname;
  const code = `const fs = require("fs"), o = {}; const t = (k, f) => { try { f(); o[k] = "yes"; } catch (e) { o[k] = "no"; } };
    t("write", () => fs.writeFileSync("/w/bench/solve/x", "x")); t("usr", () => fs.writeFileSync("/usr/x", "x")); t("repo", () => fs.readFileSync(process.argv[1])); t("tmp", () => fs.writeFileSync(process.argv[2], "x"));
    o.env = Object.keys(process.env).filter((k) => !["PATH", "PWD"].includes(k)); o.links = Object.values(require("os").networkInterfaces()).flat().filter((x) => !x.internal).length;
    fetch("http://1.1.1.1", { signal: AbortSignal.timeout(3000) }).then(() => "yes", () => "no").then((net) => console.log(JSON.stringify({ ...o, net })));`;
  const r = spawnSync("bwrap", box("-e", code, home, mark), { encoding: "utf8", env: { ...process.env, SECRET: "x" } });
  assert.deepEqual(JSON.parse(r.stdout), { write: "no", usr: "no", repo: "no", tmp: "yes", env: [], links: 0, net: "no" });
  assert.throws(() => readFileSync(mark)); // what it wrote to /tmp was the box's own
});

test("the scrambled arm keeps the task and loses the lesson", () => {
  const a = prompt("g1b", "lots"), b = prompt("scrambled", "lots"), task = (s) => s.slice(s.lastIndexOf("\n# Your task\n"));
  assert.equal(task(a), task(b)); assert.notEqual(a, b);
});

test("the committed CPU run grades to its committed results", async () => {
  const plan = { name: "cpu", ...P.cpu }, dir = new URL("../gpu/runs/cpu/", import.meta.url).pathname;
  assert.equal(JSON.stringify(await results(plan, dir), null, 1) + "\n", readFileSync(join(dir, "results.json"), "utf8"));
});

test("an answer cut off at the token limit is not solved, even with a right program in it", async () => {
  const from = new URL("../gpu/runs/cpu/", import.meta.url).pathname, at = mkdtempSync(join(tmpdir(), "cut-"));
  for (const f of readdirSync(from).filter((f) => f.endsWith(".gz"))) writeFileSync(join(at, f), gzipSync(gunzipSync(readFileSync(join(from, f))).toString("utf8").replace(/"finish": "stop"/g, '"finish": "length"')));
  const [m] = Object.values((await results({ name: "cpu", ...P.cpu }, at)).models);
  for (const a of Object.values(m.arms)) assert.deepEqual([a.solved, a.failures], [0, { "cut off": a.of }]);
});

test("a push is private and on the T4s, a part-finished run is resumed, and a finished one is not pushed again", async () => {
  const at = mkdtempSync(join(tmpdir(), "fake-")), plan = { ...P.cpu, dir: join(at, "runs") }, [model] = plan.models;
  const old = { ...process.env };
  Object.assign(process.env, { FAKE_KAGGLE: at, KAGGLE_POLL_SECONDS: "0", KAGGLE_API_TOKEN: "not-a-token", KAGGLE_CLI: new URL("./fake-kaggle.mjs", import.meta.url).pathname });
  try {
    await onKaggle(plan); await onKaggle(plan);
  } finally { process.env = old; }
  assert.deepEqual(readFileSync(join(at, "log"), "utf8").trim().split("\n"), ["1,2", "2"].map((s) => `push private=true NvidiaTeslaT4 ${s}`));
  assert.deepEqual([...saved(plan.dir, model, job(plan, model, []).sha).learners.keys()], seedsOf(plan));
  assert.throws(() => saved(plan.dir, model, "another job"), /answers another job/);
});

test("the token stays out of the package, and no token means no run", () => {
  const text = script(job(P.cpu, P.cpu.models[0], [1]));
  assert.ok(!/@@/.test(text)); assert.ok(text.length < 1_000_000);
  assert.equal(hasToken({ KAGGLE_CONFIG_DIR: mkdtempSync(join(tmpdir(), "none-")) }), false);
});
