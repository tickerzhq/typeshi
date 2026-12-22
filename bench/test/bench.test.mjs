// node --test bench/test/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BASE, CORPUS, NEGATIVES, SPEC_TREE, CODE_CHOICES, render, parse, renderCode, parseCode, roundTrips, machineRoundTrips, makeView, codeView, intent, same } from "../evolve/tree.mjs";
import { mutate, lossless, specOf } from "../evolve/evolve.mjs";
import { checkSource, checkerAgrees } from "../evolve/check.mjs";
import { typeshiBin } from "../lib/common.mjs";
import { pairReport } from "../evolve/pair.mjs";
import { createClient, keyStatus } from "../lib/model.mjs";
import { grade, tasks } from "../suites/fixrate.mjs";
import { readFileSync } from "node:fs";
import { ROOT } from "../lib/common.mjs";
import { join } from "node:path";

const ALL = [...CORPUS, ...NEGATIVES.map((n) => n.tree), SPEC_TREE];
let BIN = null;
try { BIN = typeshiBin(); } catch { /* the checker tests skip, and say why */ }
const needsBin = { skip: BIN ? false : "no typeshi binary: run cargo build --release" };

test("shipped views are lossless on good, bad and reference trees", () => {
  for (const v of Object.values(BASE)) assert.ok(roundTrips(v, ALL).ok, v.id);
  assert.ok(machineRoundTrips(BASE.machine, ALL).ok);
});

test("the code view is real typeshi: gm!, stealth_launch, frame, cap_table, lock_in fn, were_so_back!", () => {
  for (const t of CORPUS) {
    const src = renderCode(t, BASE.code);
    for (const kw of [/^gm!\("\w+"\);$/m, /^stealth_launch \w+ \{$/m, /^ {4}frame \w+ \{$/m, /^ {4}cap_table \w+ \{$/m, /^ {4}lock_in fn \w+\(ctx[^)]*\) -> W \{$/m, /^ {8}were_so_back!\(\)$/m]) assert.match(src, kw, t.name);
    assert.doesNotMatch(src, /number_go_down|^\s*frame \w+ \w+:/m, t.name);
  }
});

test("every corpus tree renders to typeshi that `typeshi check` passes, and reads back to the same tree", needsBin, () => {
  for (const t of CORPUS) {
    const src = renderCode(t, BASE.code);
    const r = checkSource(src, BIN);
    assert.ok(r.ok, `${t.name}: ${r.out}`);
    assert.ok(same(parseCode(src, BASE.code), t), t.name);
  }
});

test("every negative tree is refused with the code for the property it breaks", needsBin, () => {
  const props = new Set();
  for (const n of NEGATIVES) {
    const r = checkSource(renderCode(n.tree, BASE.code), BIN);
    assert.equal(r.ok, false, n.tree.name);
    assert.ok(r.codes.includes(n.expect), `${n.tree.name}: expected ${n.expect}, got ${r.codes}`);
    props.add(n.property);
  }
  assert.deepEqual([...props].sort(), ["conservation", "owners", "units"]);
  assert.deepEqual([...new Set(NEGATIVES.map((n) => n.expect))].sort(), ["SHI001", "SHI002", "SHI006", "SHI007"]);
});

test("each negative differs from a passing program in the one property it breaks", () => {
  for (const n of NEGATIVES) assert.ok(!CORPUS.some((t) => same(t, n.tree)), n.tree.name);
});

test("every keyword and layout choice the evolve loop may draw is accepted by the compiler", needsBin, () => {
  for (const [g, axes] of Object.entries(CODE_CHOICES)) for (const [k, opts] of Object.entries(axes)) for (const o of opts) {
    const v = codeView(`t/${k}`, g === "kw" ? { [k]: o } : {}, g === "lay" ? { [k]: o } : {});
    assert.ok(roundTrips(v, ALL).ok, v.id);
    assert.ok(checkerAgrees(v, BIN).ok, `${k}=${o}`);
  }
});

test("a code view with a keyword the compiler does not know is rejected by the gate", needsBin, () => {
  const fake = codeView("fake", { frame: "struct" });
  assert.ok(roundTrips(fake, CORPUS).ok, "it round-trips, so only the checker can catch it");
  assert.equal(lossless(fake).ok, false);
});

test("an ambiguous English view is rejected", () => {
  const bad = makeView("bad", "english", { ...BASE.english.t, add: "Do {arg} to {target}.", sub: "Do {arg} to {target}." });
  assert.equal(roundTrips(bad, CORPUS).ok, false);
});

test("a lossy English view is rejected", () => {
  const bad = makeView("bad", "english", BASE.english.t, "{n}", " and "); // drops types
  assert.equal(roundTrips(bad, CORPUS).ok, false);
});

test("intent names every unit, record, function and owner tie", () => {
  for (const t of [...CORPUS, ...NEGATIVES.map((n) => n.tree)]) {
    const s = intent(t);
    for (const k of t.tickers) assert.ok(s.includes(k.name), k.name);
    for (const f of t.frames) assert.ok(s.includes(f.name), f.name);
    for (const f of t.fns) { assert.ok(s.includes(f.name), f.name); if (f.mints) assert.match(s, /mints on purpose/); }
  }
  assert.match(intent(NEGATIVES.find((n) => n.expect === "SHI001").tree), /no owner check/);
});

test("the spec shown to a model never contains a corpus program", () => {
  for (const v of Object.values(BASE)) { const spec = specOf(v); for (const t of CORPUS) assert.ok(!spec.includes(`stealth_launch ${t.name} `) && !spec.includes(`Program ${t.name}.`), `${v.id} leaks ${t.name}`); }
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

test("mutations are deterministic for a seed, and code mutations stay inside the compiler's choices", () => {
  const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const a = mutate(BASE.code, rng(7), 1), b = mutate(BASE.code, rng(7), 1);
  assert.deepEqual(a, b);
  const r = rng(3);
  for (let i = 0; i < 50; i++) {
    const m = mutate(BASE.code, r, i);
    for (const [g, axes] of Object.entries(CODE_CHOICES)) for (const [k, opts] of Object.entries(axes)) assert.ok(opts.includes(m[g][k]), `${k}=${m[g][k]}`);
  }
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

test("the site's wasm compiler and the native binary agree on every good and bad tree", needsBin, async () => {
  const { wasmCheck } = await import("../../site/experiments/compiler.mjs");
  const native = checkerAgrees(BASE.code);
  const wasm = checkerAgrees(BASE.code, wasmCheck);
  assert.ok(native.ok && wasm.ok);
  assert.deepEqual(wasm.good.map((g) => g.passes), native.good.map((g) => g.passes));
  assert.deepEqual(wasm.bad.map((b) => b.codes.sort()), native.bad.map((b) => b.codes.sort()));
});

test("a source that changes a fixed vault account is refused, never read back as the original", () => {
  for (const view of [BASE.code, codeView("code/alt", { frame: "term_sheet" }, { indent: 2, inlineFields: true, signerFirst: true })]) {
    const good = renderCode(SPEC_TREE, view);
    assert.ok(same(parseCode(good, view), SPEC_TREE));
    const edits = {
      "owner check is always false": ["vault_tokens.owner == vault.key()", "false"],
      "owner check is always true": ["vault_tokens.owner == vault.key()", "1 == 1"],
      "owner check dropped": [", constraint = vault_tokens.owner == vault.key()", ""],
      "another vault": ['seeds = [b"vault"]', 'seeds = [b"other"]'],
      "vault address not checked": ['#[account(seeds = [b"vault"], bump)]', ""],
      "vault tokens not writable": ["mut, constraint", "constraint"],
      "token program dropped": ["token_program,", ""],
      "another program address": ["gm!(\"7", "gm!(\"8"],
    };
    for (const [why, [from, to]] of Object.entries(edits)) {
      const bad = good.replace(from, to);
      assert.notEqual(bad, good, why);
      assert.throws(() => parseCode(bad, view), /must declare|program address/, why);
    }
  }
});
