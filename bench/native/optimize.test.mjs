// node --test bench/native/optimize.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { transpile } from "../../site/src/wasm/typeshi_wasm.js";
import { CORPUS, NEGATIVES, PROGRAM_ID, codeView, renderCode } from "./tree.mjs";
import { dialects, optimizeSource, study } from "./optimize.mjs";

const original = codeView("n0");
const rust = source => {
  const result = JSON.parse(transpile(source, false));
  assert.ok(result.ok && result.rust);
  return result.rust;
};

test("the full native search reproduces the 13-fixture study", () => {
  const result = study();
  assert.deepEqual(result.programs, ["vault", "lend", "feed", "tip_jar", "rewards", "split"]);
  assert.equal(result.acceptedPrograms, 6);
  assert.equal(result.rejectedPrograms, 7);
  assert.equal(result.variants, 256);
  assert.equal(result.compilations, 3328);
  assert.equal(result.allRoundTrips, 256);
  assert.equal(result.allExpectedDecisions, 256);
  assert.equal(result.identicalRust, 64);
  assert.equal(result.eligible, 64);
  assert.equal(result.shorterEligible, 50);
  assert.equal(result.shortest.id, "n56");
  assert.equal(result.baseline.sourceBytes, 7517);
  assert.equal(result.shortest.sourceBytes, 6699);
  assert.equal(result.baseline.lexicalTokens, 1676);
  assert.equal(result.shortest.lexicalTokens, 1668);
  for (const tree of CORPUS) {
    assert.equal(rust(renderCode(tree, result.shortest)), rust(renderCode(tree, original)));
  }
});

test("the plain dialect compiles every fixture the same, through the compiler's own rewrite", () => {
  const result = dialects();
  assert.equal(result.fixtures, 13);
  assert.equal(result.agree, 13);
  assert.deepEqual(result.slang, { sourceBytes: 7517, lexicalTokens: 1676 });
  assert.deepEqual(result.plain, { sourceBytes: 7287, lexicalTokens: 1719 });
});

test("an individual program keeps its own logging and account order", () => {
  const view = codeView("custom", { add: "aura_farm" }, { signerFirst: true });
  const source = renderCode({ ...CORPUS[0], name: "savings" }, view);
  const optimized = optimizeSource(source);
  assert.ok(Buffer.byteLength(optimized) < Buffer.byteLength(source));
  assert.equal(rust(optimized), rust(source));
  assert.equal(optimizeSource(optimized), optimized);
});

test("refuse unrepresentable details, extra syntax and invalid programs", () => {
  const source = renderCode(CORPUS[0], original);
  for (const changed of [
    "// preserve my note\n" + source,
    source.replace(PROGRAM_ID, "another_program_id"),
    source.replace("vault_tokens.owner", "other.owner"),
    source + "extra();\n",
  ]) assert.throws(() => optimizeSource(changed), /Unsupported source/);
  assert.throws(() => optimizeSource(renderCode(NEGATIVES[0].tree, original)), /did not compile/);
});
