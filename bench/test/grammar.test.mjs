import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ask, execute, replyOf, scrub, veil } from "../wordless/run.mjs";
import { readInvention, seedOf } from "../nested/run.mjs";
import { apply, asked, held, hidden, shown } from "../nested/world.mjs";
import { load as loadOld } from "../unfenced/run.mjs";
import { inventPrompt as unknownPrompt } from "../unknown/run.mjs";
import { prompts as depthPrompts } from "../depth/run.mjs";
import { ALL, ARMS, CHECKS, chosen, flags, gate, inventPrompt, INVENTORS, judgePrompt, learned, load, MOST, oldLanguage, prompts, reading, regrade, judged, say, trusted, verdict, WAYS } from "../grammar/run.mjs";

const at = (p) => fileURLToPath(new URL(p, import.meta.url)), old = (dir, run) => loadOld(run, at(`../${dir}/runs`)).inv, page = readFileSync(at("../grammar/README.md"), "utf8");
const line = (x) => JSON.stringify(x), turn = (id, text) => line({ type: "assistant", message: { id, content: [{ type: "text", text }] } }), end = (more) => line({ type: "result", is_error: false, num_turns: 1, result: "", ...more });

test("a reply in one turn, in two turns, and one that failed", () => {
  assert.equal(replyOf([line({ type: "system" }), turn("a", "hello"), end({ result: "hello" })].join("\n")).text, "hello");
  // Cut off in the middle of a string, and gone on in a second turn. The result line holds only the last turn.
  const two = replyOf([turn("a", "```json\n[\"+\", \"*"), turn("b", "-\"]\n```"), end({ num_turns: 2, result: "-\"]\n```" })].join("\n")); assert.equal(two.failed, null); assert.equal(two.turns, 2); assert.equal(two.text, "```json\n[\"+\", \"*-\"]\n```");
  // One turn printed as several blocks is one turn.
  assert.equal(replyOf([turn("a", "x"), turn("a", "y"), end({ result: "xy" })].join("\n")).turns, 1);
  assert.match(replyOf(end({ is_error: true, result: "limit reached" })).failed, /limit reached/); assert.match(replyOf(`${turn("a", "half")}\n{"type":"resu`).failed, /without a result/); assert.equal(replyOf(turn("a", "half")).said, "half");
});
// A command that prints the lines of a file beside it, then ends or hangs.
const FAKE = (after) => `#!${process.execPath}\nconst out = require("fs").readFileSync(__dirname + "/lines", "utf8"); process.stdin.resume().on("end", () => { console.log(out); ${after} });\n`, HANG = "setInterval(() => {}, 1000);";
const fake = async (lines, after, go) => {
  const dir = mkdtempSync(join(tmpdir(), "fake-")), was = process.env.PATH; writeFileSync(join(dir, "claude"), FAKE(after)); writeFileSync(join(dir, "lines"), lines.join("\n")); chmodSync(join(dir, "claude"), 0o755); process.env.PATH = `${dir}:${was}`;
  try { return await go(); } finally { process.env.PATH = was; rmSync(dir, { recursive: true, force: true }); }
};
test("what a fake command prints is kept before it is read, whether it answers, fails or is stopped", async () => {
  const kept = [], keep = (out) => kept.push(out);
  assert.equal(await fake([turn("a", "one "), turn("b", "two"), end({ num_turns: 2, result: "two" })], "", () => ask("q", 0, keep)), "one two"); assert.ok(kept[0].includes("one "));
  await assert.rejects(fake([turn("a", "lost?"), end({ is_error: true, result: "broke" })], "", () => ask("q", 0, keep)), /broke/); assert.ok(kept[1].includes("lost?"));
  assert.equal(await fake([turn("a", "slow")], HANG, () => ask("q", 1500, keep)), null); assert.ok(kept[2].includes("slow"));
});
test("names of models and sessions do not reach a saved failure", () => assert.equal(scrub("claude-x-1[1m] 01234567-89ab-cdef-0123-456789abcdef req_01ab someone@example.com ok"), "(model) (id) (id) (address) ok"));

test("the inventor is told what the last ones were told, with the ways named, six behaviours more and a sentence on its rule", () => {
  const was = unknownPrompt("given").split("\n"), now = inventPrompt().split("\n"), gone = was.filter((l) => !now.includes(l));
  assert.equal(gone.length, 3); for (const w of WAYS) { assert.ok(now.some((l) => l.endsWith(w)), w); assert.ok(page.includes(w), w); }
  ALL.forEach((t, k) => assert.ok(inventPrompt().includes(`(${k + 1})\n${shown(k).map((l) => `${line(l)} -> ${line(apply(t, l))}`).join("\n")}`), k + 1)); assert.equal(ALL.length, 32);
});
test("no behaviour shown does what a question does on the hidden lists, and no list shown is asked or graded", () => {
  const probe = held.flatMap((_, k) => hidden(k)), print = (t) => line(probe.map((l) => apply(t, l))), seen = new Set(ALL.map(print)), used = new Set(held.flatMap((_, k) => [...asked(k), ...hidden(k)]).map(line));
  assert.equal(seen.size, ALL.length); for (const q of held) { assert.ok(!seen.has(print(q))); } held.forEach((q, i) => ALL.forEach((t) => assert.ok(hidden(i).some((l) => line(apply(q, l)) !== line(apply(t, l))))));
  ALL.forEach((_, k) => assert.ok(shown(k).every((l) => !used.has(line(l)))));
});
test("the old checks as flags, both ways, on the saved languages", () => {
  for (const run of ["given-gus", "given-hal"]) assert.ok(flags(old("unfenced", run)).some((f) => f.startsWith("counts")), run);
  for (const run of ["given-cor", "given-dot"]) assert.ok(flags(old("nested", run)).some((f) => f.startsWith("brackets")), run);
  for (const run of Object.keys(CHECKS)) { assert.deepEqual(flags(oldLanguage(run)), [], run); assert.deepEqual(gate(oldLanguage(run)), [], run); }
  // Both false alarms of the last run are still there, which is why a flag refuses nothing.
  assert.ok(flags(old("unknown", "given-kit")).length); assert.ok(flags(old("unknown", "given-ivo")).length);
});
test("a language with one wrong program is refused", () => { const inv = oldLanguage("given-lou"); assert.deepEqual(gate({ ...inv, programs: inv.programs.map((p, k) => (k === 27 ? "+" : p)) }), ["program 28: wrong output on some list"]); assert.deepEqual(gate({ ...inv, programs: inv.programs.slice(1) }), ["wrong number of programs"]); });
test("an answer with words before its two blocks can be read", () => assert.equal(readInvention("How parts are found.\n```js\nfunction run(){}\n```\n```json\n[\"+\"]\n```", "given").programs[0], "+"));
test("the judge sees the language and the list, and only a verdict it can write counts", () => {
  const inv = oldLanguage("given-jun"), p = judgePrompt(inv); for (const w of WAYS) assert.ok(p.includes(w)); inv.programs.forEach((x, k) => assert.ok(p.includes(`\n${x}\n${say(ALL[k])}`)));
  const j = (x) => `thinking\n\`\`\`json\n${x}\n\`\`\``; assert.deepEqual(verdict(j('{"ways":[],"why":"a","nearest":"b"}')), { ways: [], why: "a", nearest: "b" }); assert.deepEqual(verdict(j('{"ways":[5]}')).ways, [5]);
  for (const bad of ["", "none", j("[]"), j('{"ways":"none"}'), j('{"ways":[9]}')]) assert.equal(verdict(bad), null, bad);
});
test("a learner is asked the same questions in the same words as in bench/depth", () => {
  for (const run of Object.keys(CHECKS)) { const now = prompts(oldLanguage(run), seedOf(run)), was = depthPrompts(run); assert.equal(now.veiled, was.nested); assert.equal(now.scrambled, was.scrambled); }
  const inv = oldLanguage("given-lou"), now = prompts(inv, seedOf("given-lou")), v = veil(inv, seedOf("given-lou")), heads = now.jumbled.slice(0, now.jumbled.indexOf("\n\nNow the other way round.")).split("\n\n").slice(1).map((b) => b.split("\n")[0]), sorted = (s) => [...s].sort().join("");
  heads.forEach((h, k) => { const p = v.hide(inv.programs[k]); assert.equal(sorted(h), sorted(p)); if (new Set(p).size > 1) assert.notEqual(h, p); });
});
test("the reading follows the rules written before the run", () => {
  const row = (arm, plain, combined) => ({ run: "x", arm, ok: "1".repeat(plain) + "0".repeat(8 - plain) + "1".repeat(combined) + "0".repeat(8 - combined) }), rows = (a, b, j = 0, s = 0) => [...Array.from({ length: 4 }, () => row("veiled", a, b)), row("jumbled", j, 0), row("scrambled", s, 0)], says = (...x) => learned(rows(...x), "x").says;
  assert.equal(says(4, 4), "learned"); assert.equal(says(8, 3), "not learned"); assert.equal(says(3, 4), "not learned"); assert.equal(says(4, 4, 4), "not learned"); assert.equal(says(4, 4, 3), "learned"); assert.equal(says(8, 8, 0, 2), "not read"); assert.equal(says(8, 8, 0, 1), "learned");
  assert.throws(() => learned(rows(8, 8).slice(1), "x")); assert.match(reading(0, []), /works/); assert.match(reading(3, []), /no inventor of six/); assert.match(reading(3, [{ says: "learned" }, { says: "not learned" }]), /and learned/); assert.match(reading(3, [{ says: "not learned" }]), /not learned/); assert.match(reading(3, [{ says: "not read" }]), /control failed/);
  assert.equal(INVENTORS.length, 6); assert.equal(MOST, 2); assert.equal(2 + 6 + 6 + MOST * Object.values(ARMS).reduce((a, b) => a + b), 26);
});
if (existsSync(at("../grammar/results.json"))) {
  const got = JSON.parse(readFileSync(at("../grammar/results.json"), "utf8")), row = (run) => got.languages.find((r) => r.run === run), works = got.languages.filter((r) => !r.refused.length), files = (run) => readdirSync(at(`../grammar/runs/${run}`));
  test("the committed table is every saved answer read again, and the prompts are the ones the script writes", () => {
    assert.deepEqual(got, { trusted: trusted(), languages: INVENTORS.map((r) => judged(r)), learners: regrade() });
    for (const run of INVENTORS) assert.equal(readFileSync(at(`../grammar/runs/${run}/invent.prompt.md`), "utf8"), inventPrompt()); for (const r of works) assert.equal(readFileSync(at(`../grammar/runs/${r.run}/judge-1.prompt.md`), "utf8"), judgePrompt(load(r.run)));
    for (const run of Object.keys(CHECKS)) assert.equal(readFileSync(at(`../grammar/check/${run}.prompt.md`), "utf8"), judgePrompt(oldLanguage(run)));
  });
  test("the page says what the readings say", () => {
    const say = (w) => (w.length ? w.join(", ") : "none"); assert.equal(works.length, 5); assert.equal(got.trusted, true); assert.deepEqual(row("given-oak").refused, ["program 29: wrong output on some list"]);
    for (const r of works) { assert.ok(page.split("\n").some((l) => l.startsWith(`| \`${r.run}\` |`) && l.endsWith(`| yes | ${say(r.ours)} | ${say(r.judge)} | ${r.relative ? "known" : "none found"} |`)), r.run); assert.deepEqual(r.says, [11, 13, 14, 15]); assert.equal(r.none, false); }
    assert.deepEqual(chosen(), []); assert.deepEqual(got.learners, []); assert.match(reading(works.length, []), /no inventor of six/);
    // Every judge named streams or ciphers of the same kind as the nearest thing.
    for (const r of works) assert.match(verdict(readFileSync(at(`../grammar/runs/${r.run}/judge-1.raw.md`), "utf8")).nearest, /time-division/);
    const all = [...INVENTORS.flatMap(files), ...readdirSync(at("../grammar/check"))], calls = all.filter((f) => f.endsWith(".raw.md")).length; assert.equal(calls, 13); assert.ok(page.includes("13 calls were made of the 32 allowed")); assert.ok(!load("given-oak").programs[28].includes("!")); assert.ok(readFileSync(at("../../docs/DIRECTION.md"), "utf8").includes("Five that work are ready")); assert.ok(!all.some((f) => f.includes("failed")));
    for (const f of INVENTORS) for (const x of files(f).filter((x) => x.endsWith(".raw.md"))) assert.ok(!readFileSync(at(`../grammar/runs/${f}/${x}`), "utf8").startsWith("Stopped after"));
  });
  test("the example on the page is a program of given-mae and is woven as the page says", () => {
    const { source, programs } = load("given-mae"), p = programs[26], part = (k) => [...p].filter((_, i) => i % 3 === k).join(""); assert.equal(p, "=&.=*.=^+"); assert.ok(page.includes(p)); assert.equal(say(ALL[26]), "for each number: if positive {join {double} and {square}} else {add one}");
    assert.deepEqual([part(0), part(1), part(2)], ["===", "&*^", "..+"]); assert.deepEqual(execute(source, [[p, [3, -2]], ["&*^", [3]], ["..+", [-2]]]), [[6, 9, -1], [6, 9], [-1]]);
  });
  test("the flag on given-rue is a false alarm: a loop runs with one mark and with three", () => { assert.deepEqual(row("given-rue").flags, ["brackets: @ fences on both sides"]); assert.deepEqual(execute(load("given-rue").source, [["@#+", [1, 9]], ["@#.@.+@..", [1, 9]]]), [[6, 9], [6, 9]]); });
}
