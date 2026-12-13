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
