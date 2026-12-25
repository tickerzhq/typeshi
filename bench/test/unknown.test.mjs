import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { held, train } from "../nested/world.mjs";
import { fences, inventPrompt as unfencedPrompt, load } from "../unfenced/run.mjs";
import { between, counted, inventPrompt, regrade } from "../unknown/run.mjs";

const at = (p) => fileURLToPath(new URL(p, import.meta.url)), old = (dir, run) => load(run, at(`../${dir}/runs`)).inv.programs;
const a = { inc: "+", dbl: "=", neg: "~", sq: "^", rev: "<", sort: "/", tail: "!", pos: ">", even: "%", big: "#" };
// Written by hand: a mark between two parts, repeated once more than any mark inside them, so the longest run splits first.
const deep = (s) => Math.max(0, ...[...s.matchAll(/([;|&@$])\1*/g)].map((m) => m[0].length)), join = (m, ...parts) => parts.join(m.repeat(1 + Math.max(...parts.map(deep))));
const tall = (p) => { const s = p.map((x) => typeof x === "string" ? a[x] : { keep: () => a[x[1]], pick: () => join("|", a[x[1]], tall(x[2]), tall(x[3])), rep: () => join("@", "+".repeat(x[1]), tall(x[2])), until: () => join("$", a[x[1]], tall(x[2])), both: () => join("&", tall(x[1]), tall(x[2])) }[x[0]]()); return s.length === 1 ? s[0] : join(";", ...s); };
const back = (p) => { const s = p.map((x) => typeof x === "string" ? a[x] : { keep: () => a[x[1]] + "?", pick: () => back(x[2]) + back(x[3]) + a[x[1]] + "@", rep: () => back(x[2]) + "*".repeat(x[1]), until: () => back(x[2]) + a[x[1]] + "$", both: () => back(x[1]) + back(x[2]) + "&" }[x[0]]()); return s.map((v, i) => v + (i ? ";" : "")).join(""); };

test("the check finds the fixed counts in both languages that had them, and in one read from the back", () => {
  for (const run of ["given-gus", "given-hal"]) assert.ok(counted(old("unfenced", run)).some((f) => f.startsWith("from the front")), run);
  assert.ok(counted(train.map(back)).some((f) => f.startsWith("from the back")));
});
test("it does not take brackets for fixed counts", () => { for (const run of ["given-cor", "given-dot"]) assert.deepEqual(counted(old("nested", run)), [], run); });
test("a language with neither passes both checks", () => { assert.deepEqual(counted(train.map(tall)), []); for (const said of [train.map(tall), [...train, ...held].map(tall)]) assert.deepEqual(fences(said).filter((f) => !between(f, said)), []); });
test("a mark that fences a part is still found", () => { const said = ["+", "?\"+\"", "&\"+\"\"=\"", "@\"=+\""], found = fences(said); assert.ok(found.some((f) => f.includes("both sides"))); assert.ok(found.every((f) => !between(f, said))); });
test("the inventor is told what the last ones were told, and two lines more", () => {
  const was = unfencedPrompt("given").split("\n"), now = inventPrompt("given").split("\n"), more = now.filter((l) => !was.includes(l));
  assert.equal(more.length, 2); assert.ok(more[0].startsWith("- No mark may take a fixed number")); assert.deepEqual(now.filter((l) => !more.includes(l)), was);
});
if (existsSync(at("../unknown/results.json"))) test("the committed table is the saved answers graded again", () => assert.deepEqual(JSON.parse(readFileSync(at("../unknown/results.json"), "utf8")), regrade()));
