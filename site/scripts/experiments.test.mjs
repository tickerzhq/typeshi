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
