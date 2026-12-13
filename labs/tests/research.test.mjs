import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { invent, blank, promote, reserve, matches } from "../worker/research.mjs";
import { runTrial } from "../../site/src/lib/evolution.ts";
const design = { law: 102, goal: 27, symbols: 2, treatment: "E", predict: "tie", ops: "&|^" };
const trial = runTrial(design, 14976270, [], () => true);

test("fresh designs use the model, invalid or repeated designs use evolution", async () => {
  const model = { run: async () => ({ response: design }) };
  const idea = await invent(model, 3, []);
  assert.deepEqual(idea.design, design);
  assert.match(idea.author, /granite/);
  assert.equal((await invent(model, 4, [trial])).author, "mutation");
  assert.equal((await invent({ run: async () => ({ response: "bad" }) }, 4, [])).author, "mutation");
  const state = {};
  for (let i = 0; i < 800; i++) assert.ok(reserve(state, 0, 10));
  assert.equal(reserve(state, 0, 1), false);
  assert.ok(reserve(state, 86400000, 10));
});
test("a rejected rule cannot replace a good one", () => {
  const r = blank();
  promote(r, trial, "test", "now");
  assert.ok(r.adoptions > 0);
  const count = r.adoptions;
  promote(r, trial, "test", "now");
  assert.equal(r.adoptions, count);
  const { mask, code } = trial.candidates[0];
  assert.ok(matches(code, mask));
  assert.equal(matches(code, mask ^ 1), false);
  assert.equal(matches("1();", mask), false);
  promote(r, { ...trial, candidates: [{ ...trial.candidates[0], code: "4" }] }, "test", "now");
  assert.equal(r.adoptions, count);
});

test("a timer writes once, retains earlier rounds, and serves inert data", async () => {
  const original = global.fetch;
  let state = { count: 1, recent: [{ seed: 1 }], history: {} },
    writes = 0;
  const env = {
    LOG: {
      get: async () => structuredClone(state),
      put: async (k, v) => {
        state = JSON.parse(v);
        writes++;
      },
    },
    AI: { run: async () => ({ response: design }) },
  };
  try {
    global.fetch = async (url) => {
      if (!url.includes("/api/evolve?")) return new Response(null, { status: 503 });
      return Response.json(trial);
    };
    const event = { scheduledTime: trial.seed * 120000 };
    await worker.scheduled(event, env);
    await worker.scheduled(event, env);
    assert.equal(writes, 1);
    assert.equal(state.count, 1);
    assert.equal(state.research.count, 1);
    const response = await worker.fetch(new Request("https://example.org/recipes"), env);
    assert.equal((await response.json()).recipes.length, trial.candidates.length);
    assert.equal(
      (await worker.fetch(new Request("https://example.org/runs", { method: "POST" }), env)).status,
      404,
    );
    assert.equal(writes, 1);
  } finally {
    global.fetch = original;
  }
});
