// The rule that reads an open model's answer on Bedrock, and that the frozen run has not changed. No model.
import { test } from "node:test";
import assert from "node:assert/strict";
import { drifted, read } from "../gpu/bedrock.mjs";
const f = "```", good = `### lots\n${f}\nfn main(x) { return x; }\n${f}`;
test("an answer in the form asked for is not touched", () => assert.equal(read("lots", good), good));
test("the only block is the answer, whatever is around it", () => assert.equal(read("lots", `### lots\nHere it is:\n${f}js\nfn main(x) { return x; }\n${f}\nDone.`), good));
test("a program with no fence is what follows the name", () => assert.equal(read("lots", "### lots\nfn main(x) { return x; }\n"), good));
test("nothing is guessed", () => { for (const raw of ["fn main(x) { return x; }", `### lots\n${f}\nfn main(`, `### a\n${f}\n1\n${f}\n### b\n${f}\n2\n${f}`]) assert.equal(read("lots", raw), raw); });
test("the full run is frozen, and nothing it depends on has changed", () => assert.deepEqual(drifted(), []));
