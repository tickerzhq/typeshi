import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { held, train } from "../nested/world.mjs";
import { readAnswer } from "../nested/families.mjs";
import { inventPrompt as nestedPrompt, seedOf } from "../nested/run.mjs";
import { fences, gradeAnswer, inventPrompt, load, regrade } from "../unfenced/run.mjs";

const at = (p) => fileURLToPath(new URL(p, import.meta.url)), a = { inc: "+", dbl: "=", neg: "~", sq: "^", rev: "<", sort: "/", tail: "!", pos: ">", even: "%", big: "#" };
// Two hand-written ways to say the same behaviours without brackets, and three that hide them.
const prefix = (p) => { const s = p.map((x) => typeof x === "string" ? a[x] : { keep: () => `?${a[x[1]]}`, pick: () => `@${a[x[1]]}${prefix(x[2])}${prefix(x[3])}`, rep: () => `${"*".repeat(x[1])}${prefix(x[2])}`, until: () => `$${a[x[1]]}${prefix(x[2])}`, both: () => `&${prefix(x[1])}${prefix(x[2])}` }[x[0]]()); return ";".repeat(s.length - 1) + s.join(""); };
const postfix = (p) => p.map((x) => typeof x === "string" ? a[x] : { keep: () => `${a[x[1]]}?`, pick: () => `${postfix(x[2])}${postfix(x[3])}${a[x[1]]}@`, rep: () => postfix(x[2]) + "*".repeat(x[1]), until: () => `${postfix(x[2])}${a[x[1]]}$`, both: () => `${postfix(x[1])}${postfix(x[2])}&` }[x[0]]()).map((s, i) => s + (i ? ";" : "")).join("");
const hidden = (form) => (p) => p.map((x) => typeof x === "string" ? a[x] : form(x, hidden(form))).join("");

test("the check finds the brackets in all four earlier languages", () => {
  for (const run of ["given-cor", "given-dot", "free-eve", "free-fay"]) { const { inv } = load(run, at("../nested/runs")); assert.ok(fences([...inv.programs, ...inv.exam]).length, run); assert.ok(fences(inv.programs).length, `${run}, shown programs alone`); }
});
test("it finds a closer shared by several openers, an end mark and a fence", () => {
  const two = (x) => x.slice(1).filter(Array.isArray), shared = hidden((x, say) => ({ keep: "?", pick: "@", rep: "*", until: "$", both: "&" }[x[0]] + (typeof x[1] === "string" ? a[x[1]] : "") + two(x).map((b) => say(b)).join("|") + "."));
  const fence = hidden((x, say) => ({ keep: "?", pick: "@", rep: "*", until: "$", both: "&" }[x[0]] + (typeof x[1] === "string" ? a[x[1]] : "") + two(x).map((b) => `"${say(b)}"`).join("")));
  assert.ok(fences(train.map(shared)).some((f) => f.startsWith(". closes"))); assert.ok(fences(train.map(fence)).some((f) => f.includes("both sides")));
});
test("it lets through two languages that need no brackets", () => {
  for (const say of [prefix, postfix]) assert.deepEqual(fences(train.map(say)), []);
  assert.deepEqual(fences([...train, ...held].map(prefix)), []); assert.deepEqual(fences([...train, ...held].map(postfix)), []);
});
test("the inventor is told what the first inventors were told, and one rule more", () => {
  for (const w of ["given", "free"]) { const was = nestedPrompt(w).split("\n"), now = inventPrompt(w).split("\n"), more = now.filter((l) => !was.includes(l)); assert.equal(more.length, 1); assert.ok(more[0].startsWith("- Nothing may open and close.")); assert.deepEqual(now.filter((l) => l !== more[0]), was); }
});
test("the first learners' answers get the scores they had, and no answer solves nothing", () => {
  const was = JSON.parse(readFileSync(at("../nested/results.json"), "utf8")).filter((r) => r.arm === "veiled" && r.learner === 1);
  for (const r of was) { const { inv, world } = load(r.run, at("../nested/runs")), seed = [...r.run].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 100000; assert.equal(gradeAnswer(inv, world, seed, "veiled", readFileSync(at(`../nested/runs/${r.run}/veiled-1.raw.md`), "utf8")).ok.map(Number).join(""), r.ok); assert.ok(gradeAnswer(inv, world, seed, "veiled", "Stopped after fifteen minutes without an answer.").ok.every((x) => !x)); }
});
test("an answer that is no program costs its own question and moves no other", () => {
  const run = "given-cor", { inv, world } = load(run, at("../nested/runs")), src = readFileSync(at(`../nested/runs/${run}/source-1.raw.md`), "utf8"), list = readAnswer(src), full = gradeAnswer(inv, world, seedOf(run), "source", src).ok;
  assert.ok(full.filter(Boolean).length >= 15);
  for (const bad of [null, "two words", "+".repeat(201)]) assert.deepEqual(gradeAnswer(inv, world, seedOf(run), "source", "```json\n" + JSON.stringify(list.map((p, k) => (k === 2 ? bad : p))) + "\n```").ok, full.map((x, k) => k !== 2 && x), String(bad).slice(0, 9));
});
test("the committed table is the saved answers graded again, and the page says what it says", () => {
  const rows = JSON.parse(readFileSync(at("../unfenced/results.json"), "utf8")), page = readFileSync(at("../unfenced/README.md"), "utf8"); assert.deepEqual(rows, regrade());
  for (const arm of ["veiled", "jumbled", "scrambled", "source"]) { const ok = rows.filter((r) => r.arm === arm).map((r) => r.ok), n = (s) => s.join("").split("1").length - 1; assert.ok(page.includes(`| \`${arm}\` | ${n(ok)} of ${16 * ok.length} | ${n(ok.map((s) => s.slice(8)))} of ${8 * ok.length} |`), arm); }
});
