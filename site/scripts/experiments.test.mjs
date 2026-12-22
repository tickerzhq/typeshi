import test from "node:test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import "../../bench/native/optimize.test.mjs";

// Recompute the displayed tables, including every miss, directly from the saved replies.
// None of these scripts makes a model call.
for (const script of ["syntax/experiment", "syntax/feedback", "repair/experiment"]) {
  test("reproduce " + script, () => {
    execFileSync(process.execPath, [fileURLToPath(new URL("../experiments/" + script + ".mjs", import.meta.url))], {
      timeout: 60000,
      stdio: ["ignore", "pipe", "inherit"],
    });
  });
}

// The gate: a grammar ships only if the compiler agrees with it. A keyword typeshi does not know is
// refused, and the frozen pilot grammar still passes against today's compiler.
test("the syntax pilot's gate refuses a grammar the compiler rejects", async () => {
  const assert = (await import("node:assert/strict")).default;
  const { codeView } = await import("../../bench/evolve/tree.mjs");
  const { gate } = await import("../experiments/syntax/experiment.mjs");
  const { readFileSync } = await import("node:fs");
  const bad = gate(codeView("code/bad", { add: "pump_it" }));
  assert.equal(bad.ok, false);
  assert.ok(bad.soundPass < bad.sound);
  const plan = JSON.parse(readFileSync(new URL("../experiments/syntax/plan.json", import.meta.url), "utf8"));
  for (const v of [plan.views.A, plan.views.B]) assert.equal(gate(v).ok, true, v.id);
});

// The words around the pilot on the scoreboard, the roadmap and in the README say what the record says.
test("the pilot's copy matches its record", async () => {
  const assert = (await import("node:assert/strict")).default;
  const { readFileSync } = await import("node:fs");
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const plan = JSON.parse(read("../experiments/syntax/plan.json"));
  const { A, B, C } = JSON.parse(read("../src/app/scoreboard/pilot.json")).outputs;
  const drawn = plan.steps.reduce((n, s) => n + s.tried, 0);
  const passed = plan.steps.reduce((n, s) => n + s.passedGate, 0);
  assert.equal(passed, drawn);
  assert.match(read("../src/app/scoreboard/Screen.tsx"), new RegExp(`made ${drawn} random draws .* all ${passed} passed`));
  assert.deepEqual(plan.views.B.kw, plan.views.A.kw);
  assert.deepEqual(plan.views.B.lay, { ...plan.views.A.lay, inlineFields: true });
  const names = { 6: "Six", 7: "seven" };
  const roadmap = read("../src/app/roadmap/Screen.tsx");
  assert.ok(roadmap.includes(`${names[plan.train]} sound programs`) && roadmap.includes(`${names[plan.broken]} broken ones`));
  const line = read("../../README.md").split("\n").find((l) => l.includes("scoreboard#evolution"));
  for (const v of [A, B, C]) assert.equal(v.correct, v.total);
  assert.ok(line.includes(`same ${A.total} new programs`));
  assert.ok(line.includes(`${((1 - B.tokens / A.tokens) * 100).toFixed(1)}% fewer tokens`));
  assert.ok(line.includes(`${((1 - C.tokens / A.tokens) * 100).toFixed(0)}% fewer than typeshi`));
});
