// node --test bench/native/neuralese.test.mjs (about 30 seconds: it runs the whole search)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { neuralese, transpile } from "../../site/src/wasm/typeshi_wasm.js";
import { Judge, OPT_IN, corpus, evaluate, search, tableJson } from "./neuralese.mjs";

const result = search();

test("the search is seeded and reports exactly what it tried", () => {
  assert.equal(result.seed, 20261214);
  assert.deepEqual([result.programs, result.fixtures, result.examples], [17, 13, 4]);
  assert.deepEqual(result.keys, { words: 29, rustForms: 14 });
  const { known, invented } = result.runs;
  assert.deepEqual(
    [known.generations, known.proposed, known.rejectedSide, known.notBetter, known.rejectedCompiler, known.notCompiled, known.accepted],
    [2, 88, 0, 84, 0, 0, 4]);
  assert.deepEqual(known.fromPlain, [["declare_id", "gm"], ["not_before", "wen"], ["lamports", "bags"], ["Result<()>", "W"]]);
  assert.deepEqual(
    [invented.generations, invented.proposed, invented.rejectedSide, invented.notBetter, invented.rejectedCompiler, invented.notCompiled, invented.accepted],
    [2, 2785, 119, 2472, 0, 188, 6]);
  for (const r of [known, invented]) {
    assert.equal(r.proposed, r.rejectedSide + r.notBetter + r.rejectedCompiler + r.notCompiled + r.accepted);
  }
});

test("invented words save 3 tokens and the opt-in line costs 136, so the winner invents none", () => {
  const { known, invented } = result.runs;
  assert.deepEqual([known.tokens, known.optIn], [9381, false]);
  assert.deepEqual([invented.tokensWithoutOptIn, invented.tokens, invented.optIn], [9378, 9514, true]);
  assert.equal(result.winner, "known");
  assert.equal(result.optIn, false);
});

test("neuralese beats plain and slang on o200k tokens", () => {
  assert.deepEqual(result.tokens, {
    slang: { all: 10019, fixtures: 4630, acceptedFixtures: 2052 },
    plain: { all: 9446, fixtures: 4400, acceptedFixtures: 1946 },
    neuralese: { all: 9381, fixtures: 4364, acceptedFixtures: 1930 },
  });
  assert.equal(result.savedVsSlang, 6.37);
  assert.equal(result.savedVsPlain, 0.69);
  assert.equal(result.beatsPlain, true);
});

test("the committed table is the winner, and the committed compiler reads it behind the opt-in", () => {
  const committed = readFileSync(new URL("../../src/neuralese.json", import.meta.url), "utf8");
  assert.equal(tableJson(result.table), committed);
  assert.equal(neuralese(), committed);
  const programs = corpus();
  const written = evaluate(programs, result.table);
  assert.ok(written.ok);
  const codes = o => o.diags.filter(d => d.severity === "error").map(d => d.code).sort().join(",");
  programs.forEach((p, i) => {
    for (const source of [written.sources[i], OPT_IN + written.sources[i]]) {
      const o = JSON.parse(transpile(source, false));
      assert.equal(o.ok, p.verdict.ok, p.name);
      if (o.ok) assert.equal(o.rust, p.verdict.rust, p.name);
      else assert.equal(codes(o), p.verdict.codes, p.name);
    }
  });
});

test("condition (b) refuses a table whose programs compile differently", () => {
  const judge = new Judge(corpus());
  const w = judge.write(result.table);
  const swapped = { ...w, sources: [w.sources[1], w.sources[0], ...w.sources.slice(2)] };
  assert.equal(judge.verify(result.table, w), true);
  assert.equal(judge.verify({ ...result.table, rust: [] }, swapped), false);
});
