// node --test bench/test/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BASE, CORPUS, render, parse, roundTrips, machineRoundTrips, makeView, intent } from "../evolve/tree.mjs";
import { mutate, evolve } from "../evolve/evolve.mjs";
import { pairReport } from "../evolve/pair.mjs";
import { createClient, keyStatus } from "../lib/model.mjs";
import { grade, tasks } from "../suites/fixrate.mjs";
import { readFileSync } from "node:fs";
import { ROOT } from "../lib/common.mjs";
import { join } from "node:path";

test("shipped views are lossless on the corpus", () => {
  assert.ok(roundTrips(BASE.code, CORPUS).ok);
  assert.ok(roundTrips(BASE.english, CORPUS).ok);
  assert.ok(machineRoundTrips(BASE.machine, CORPUS).ok);
});

test("an ambiguous view is rejected", () => {
  const bad = makeView("bad", "code", { ...BASE.code.t, add: "do {target} {arg}", sub: "do {target} {arg}" });
  assert.equal(roundTrips(bad, CORPUS).ok, false);
});

test("a lossy view is rejected", () => {
  const bad = makeView("bad", "code", BASE.code.t, "{n}", ", "); // drops types
  assert.equal(roundTrips(bad, CORPUS).ok, false);
});

test("intent mentions every function", () => {
  for (const t of CORPUS) for (const f of t.fns) assert.ok(intent(t).includes(f.name));
});

test("dry run spends nothing, scores nothing, ships nothing", async () => {
  const c = createClient({ live: false });
  assert.equal(c.state.mode, "dry");
  const r = await c.complete("x");
  assert.equal(r.dry, true);
});

test("live without a key falls back to dry", () => {
  if (keyStatus().have) return;
  const c = createClient({ live: true });
  assert.equal(c.state.mode, "dry");
  assert.match(c.state.note, /AI_GATEWAY_API_KEY/);
});

test("the budget is enforced before a call is sent", async () => {
  process.env.AI_GATEWAY_API_KEY ??= "test-key-not-used";
  const c = createClient({ live: true, budgetUsd: 0.0000001 });
  await assert.rejects(() => c.complete("hello"), /budget/);
});

test("mutations are deterministic for a seed", () => {
  const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const a = mutate(BASE.code, rng(7), 1), b = mutate(BASE.code, rng(7), 1);
  assert.deepEqual(a, b);
});

test("the grader rejects the broken original, an empty file, and accepts a reference fix", () => {
  for (const t of tasks()) {
    const orig = readFileSync(join(ROOT, t.path), "utf8");
    assert.equal(grade(orig, orig).pass, false, t.id);
    assert.equal(grade(orig, "").pass, false, t.id);
    if (t.solution) assert.equal(grade(orig, readFileSync(join(ROOT, t.solution), "utf8")).pass, true, t.id);
  }
});

test("pair report: independent errors give low correlation, identical errors give high", () => {
  const wrong = (t) => ({ ...t, name: t.name + "x" });
  const t = CORPUS;
  const same = t.map((x, i) => ({ task: x.name, a: i < 2 ? wrong(x) : x, b: i < 2 ? wrong(x) : x }));
  const indep = t.map((x, i) => ({ task: x.name, a: i % 2 ? wrong(x) : x, b: i % 3 === 0 ? wrong(x) : x }));
  assert.ok(pairReport(same).errorPhi > 0.99);
  assert.ok(Math.abs(pairReport(indep).errorPhi) < 0.5);
  assert.equal(pairReport(same).precisionAccepted, (t.length - 2) / (t.length));
});

test("task data never chooses a program: a test's cmd field is ignored", async () => {
  const { VERIFIERS } = await import("../suites/verify.mjs");
  for (const [lang, v] of Object.entries(VERIFIERS)) {
    const [cmd] = v.run("x");
    assert.equal(cmd, v.bin, lang);
    if (v.exec) assert.equal(v.exec("x", ["; rm -rf /"])[0], v.bin, lang);
  }
  const src = readFileSync(join(ROOT, "bench/suites/verify.mjs"), "utf8");
  assert.doesNotMatch(src, /t\.cmd/);
});
