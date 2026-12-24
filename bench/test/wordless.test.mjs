import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { test } from "node:test";
import { apply, held, train } from "../wordless/world.mjs";
import { complete, execute, gate, gradeAnswer, jailed, prompts, regrade, veil, wordless } from "../wordless/run.mjs";

const glyph = { inc: "+", dbl: "=", neg: "~", sq: "^", pos: ">", even: "%", sort: "/", rev: "<", sum: "&", len: "#", tail: "!" };
const source = `function run(p,l){const f={"+":l=>l.map(x=>x+1),"=":l=>l.map(x=>x*2),"~":l=>l.map(x=>0-x),"^":l=>l.map(x=>x*x),">":l=>l.filter(x=>x>0),"%":l=>l.filter(x=>x%2===0),"/":l=>[...l].sort((a,b)=>a-b),"<":l=>[...l].reverse(),"&":l=>[l.reduce((a,b)=>a+b,0)],"#":l=>[l.length],"!":l=>l.slice(1)};return [...p].reduce((v,c)=>f[c](v),l)}`;
const write = (t) => t.map((s) => glyph[s]).join("");
const inv = { source, programs: train.map(write) };

test("no asked behaviour was shown, and every part of one was", () => {
  const parts = new Set(train.flat());
  for (const h of held) { assert.ok(!train.some((t) => t.join() === h.join())); h.forEach((s) => assert.ok(parts.has(s))); }
});
test("letters, digits and spaces are refused in any script", () => {
  for (const s of ["a+", "+1", "+ +", "間", "٣", ""]) assert.ok(!wordless(s));
  assert.ok(wordless("+>\u2801"));
});
test("a right notation passes the gate, a wrong or worded one does not", () => {
  assert.deepEqual(gate(inv), []);
  assert.equal(gate({ source, programs: ["=", ...inv.programs.slice(1)] }).length, 1);
  assert.equal(gate({ source, programs: ["x", ...inv.programs.slice(1)] }).length, 1);
});
test("right answers score full marks through the veil, and one wrong answer costs one", () => {
  const v = veil(inv, 5), right = held.map((t) => v.hide(write(t))), raw = (a) => "```json\n" + JSON.stringify(a) + "\n```";
  assert.ok(gradeAnswer(inv, 5, "veiled", raw(right)).every(Boolean));
  assert.equal(gradeAnswer(inv, 5, "veiled", raw([right[1], ...right.slice(1)])).filter(Boolean).length, 11);
  for (const a of ["no idea", "null", raw(null), raw({}), raw(3)]) assert.equal(gradeAnswer(inv, 5, "veiled", a).filter(Boolean).length, 0);
});
test("the veiled prompts carry none of the notation's own glyphs in a program", () => {
  const p = prompts(inv, 5), v = veil(inv, 5);
  for (const arm of ["veiled", "scrambled"]) for (const q of inv.programs) { assert.ok(p[arm].includes(v.hide(q))); assert.ok(!p[arm].includes(`\n${q}\n`)); }
  assert.ok(!p.veiled.includes("function run") && !p.seen.includes("function run"));
});
test("the model's interpreter gets no process object", () => {
  const bad = `function run(){return [typeof this.constructor.constructor("return typeof process")() === "string" ? this.constructor.constructor("return typeof process")() : 0]}`;
  assert.deepEqual(execute(bad, [["+", []]]), [["undefined"]]);
});
test("its process cannot reach a file, another process or the network", async () => {
  const server = createServer().listen(0, "127.0.0.1"); await new Promise((ok) => server.on("listening", ok));
  const dial = `require("net").connect(${server.address().port},"127.0.0.1").on("connect",()=>{console.log("open");process.exit()}).on("error",()=>console.log("shut"))`;
  const tryIt = (code) => `try{${code};console.log("open")}catch{console.log("shut")}`;
  try {
    assert.equal(spawnSync(process.execPath, ["-e", dial], { encoding: "utf8" }).stdout.trim(), "open");
    assert.equal(jailed(`process.on("uncaughtException",()=>{console.log("shut");process.exit()});${dial}`).trim(), "shut");
    assert.equal(jailed(tryIt(`require("fs").readFileSync("/etc/hosts")`)).trim(), "shut");
    assert.equal(jailed(tryIt(`require("child_process").execSync("true")`)).trim(), "shut");
  } finally { server.close(); }
});
test("a missing answer is an error, never a pass", () => {
  for (const out of [[], [1], null, {}]) assert.throws(() => complete(out, 2));
  assert.deepEqual(complete([null, [1]], 2), [null, [1]]);
});
test("the committed results are what the raw answers grade to", { skip: !existsSync(new URL("../wordless/results.json", import.meta.url)) }, () => {
  assert.deepEqual(regrade(), JSON.parse(readFileSync(new URL("../wordless/results.json", import.meta.url), "utf8")));
});
