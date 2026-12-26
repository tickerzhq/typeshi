import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { execute, same, veil, wordless } from "../wordless/run.mjs";
import { seedOf } from "../nested/run.mjs";
import { apply, asked, held, hidden, NESTED, shown, train } from "../nested/world.mjs";
import { ARMS, before, chance, COMBINED, DEEP, EXTRA, LANGUAGES, load, prompts, reading, regrade, right, WRITTEN } from "../depth/run.mjs";

const at = (p) => fileURLToPath(new URL(p, import.meta.url)), FORMS = ["pick", "rep", "until", "both"], probe = held.flatMap((_, k) => hidden(k)), print = (t) => JSON.stringify(probe.map((l) => apply(t, l)));
const inside = (s) => (typeof s === "string" || s[0] === "keep" ? [] : s.slice(1).filter(Array.isArray));
/** Every stretch of steps in a program and in its parts, however deep. */
const pieces = (t) => [...t.flatMap((_, i) => t.slice(i).map((_, j) => t.slice(i, i + j + 1))), ...t.flatMap(inside).flatMap(pieces)];
/** Which form sits inside which. */
const pairs = (t, over = null) => t.flatMap((s) => (typeof s === "string" || !FORMS.includes(s[0]) ? [] : [...(over ? [`${s[0]} in ${over}`] : []), ...inside(s).flatMap((p) => pairs(p, s[0]))]));
const all = [...EXTRA.nested, ...EXTRA.flat], questions = held.map(print);

for (const run of LANGUAGES) {
  const { inv } = load(run);
  test(`${run}: every extra program does what it is shown to do, in marks the 26 already use`, () => {
    for (const arm of ["nested", "flat"]) WRITTEN[run][arm].forEach((p, i) => {
      const lists = [...probe, ...shown(train.length + i)]; assert.ok(wordless(p)); assert.ok([...p].every((c) => inv.programs.join("").includes(c)), p);
      assert.deepEqual(execute(inv.source, lists.map((l) => [p, l])), lists.map((l) => apply(EXTRA[arm][i], l)), `${arm} ${i + 1}`);
    });
  });
  test(`${run}: the prompts are the first learners' prompt and six blocks more`, () => {
    const first = readFileSync(at(`../unknown/runs/${run}/veiled-1.prompt.md`), "utf8"), now = prompts(run), cut = first.indexOf("\n\nNow the other way round."), v = veil(inv, seedOf(run));
    for (const arm of ["nested", "flat"]) {
      assert.ok(now[arm].startsWith(first.slice(0, cut))); assert.ok(now[arm].endsWith(first.slice(cut)));
      const more = now[arm].slice(cut, now[arm].length - (first.length - cut)).trim().split("\n\n"); assert.deepEqual(more.map((b) => b.split("\n")[0]), WRITTEN[run][arm].map(v.hide)); assert.ok(more.every((b) => b.split("\n").length === 7));
    }
    const blocks = (t) => t.slice(0, t.indexOf("\n\nNow the other way round.")).split("\n\n").slice(1), a = blocks(now.nested), b = blocks(now.scrambled), body = (x) => x.slice(x.indexOf("\n"));
    assert.deepEqual(b.map((x) => x.split("\n")[0]), a.map((x) => x.split("\n")[0])); assert.deepEqual(b.map(body).sort(), a.map(body).sort()); assert.ok(b.every((x, k) => body(x) !== body(a[k])));
  });
}
test("no extra program does what a question does, and none does what one of the 26 or another extra does", () => {
  const seen = [...train, ...all].map(print); assert.equal(new Set(seen).size, seen.length); for (const p of seen) assert.ok(!questions.includes(p));
});
test("no extra program holds a piece of a question that the 26 did not already hold", () => {
  const known = new Set(train.flatMap(pieces).map(print)), want = new Set(held.flatMap(pieces).map(print).filter((p) => !known.has(p))); assert.ok(want.size > 10);
  for (const t of all) for (const p of pieces(t)) assert.ok(!want.has(print(p)), JSON.stringify(p));
});
test("the nested six put a form in a form, in pairs no question uses, and the flat six are their inner forms alone", () => {
  assert.deepEqual([...new Set(EXTRA.nested.flatMap((t) => pairs(t)))].sort(), ["both in both", "both in pick", "pick in until"]); assert.ok(EXTRA.nested.every((t) => pairs(t).length === 1));
  const used = new Set(held.flatMap((t) => pairs(t))); assert.deepEqual([...used].sort(), ["both in rep", "pick in both", "pick in pick", "pick in rep", "rep in both", "rep in pick", "until in both", "until in pick"]);
  assert.ok(EXTRA.nested.flatMap((t) => pairs(t)).every((p) => !used.has(p))); assert.deepEqual([...train, ...EXTRA.flat].flatMap((t) => pairs(t)), []);
  EXTRA.nested.forEach((t, i) => assert.ok(pieces(t).some((p) => same(p, EXTRA.flat[i])), i));
});
test("the lists shown beside the extra programs are not lists a question is asked or graded on", () => {
  const used = new Set(held.flatMap((_, k) => [...asked(k), ...hidden(k)]).map((l) => JSON.stringify(l))); for (let k = train.length; k < train.length + 6; k++) assert.ok(shown(k).every((l) => !used.has(JSON.stringify(l))));
});
test("how close they come: which hand-written answers have the shape of an extra program", () => {
  // The shape is the program with every mark that is not a sign of depth turned into the same one.
  const depth = { "given-jun": /[^.:]/gu, "given-lou": /[^.]/gu }, answers = { "given-jun": { 11: "=.$..*.:-:/", 13: "%.#..+:-", 14: "=.+.+.+:%:.=::+", 15: "$.%..*.:-:^" }, "given-lou": { 11: "&...?..$.*~.^..", 13: "?...:..@.#+~..", 14: "&...+..++?..:.+.", 15: "?....$...?..:.*~.=..." } };
  const shape = (run, p) => p.replace(depth[run], "o"), like = (run) => Object.entries(answers[run]).filter(([, p]) => WRITTEN[run].nested.some((x) => shape(run, x) === shape(run, p))).map(([q]) => +q);
  assert.deepEqual(like("given-jun"), [11, 15]); assert.deepEqual(like("given-lou"), [13]);
});
test("the reading follows the rules written before the run", () => {
  const row = (run, arm, n) => ({ run, arm, ok: "0".repeat(NESTED) + "1".repeat(n) + "0".repeat(8 - n) }), rows = (n, f, c = 0) => LANGUAGES.flatMap((run) => [...Array.from({ length: 4 }, () => row(run, "nested", n)), ...Array.from({ length: 4 }, () => row(run, "flat", f)), row(run, "scrambled", c)]);
  assert.equal(chance(rows(6, 3)), 1 / 4900); assert.equal(chance(rows(3, 3)), 1);
  for (const [n, f, c, says] of [[6, 3, 0, "shown too little"], [6, 6, 0, "the number of examples"], [3, 3, 0, "the unfamiliar grammar is the likelier limit"], [3, 1, 0, "depth helps, and six programs are not enough"], [3, 5, 0, "flat passed and nested did not, which nothing here explains"], [6, 3, 2, "the control failed, so nothing is read"]]) assert.equal(reading(rows(n, f, c)).says, says);
});
