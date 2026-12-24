// node --test bench/test/teach.test.mjs (needs `npm ci` in site/ for the tokenizer). The model here is a script: these
// tests show the loop's machinery works. They say nothing about whether a real model can learn typeshi.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { MAX_CHANGES, SHIPPED, TASKS, apply, examPrompt, grade, meaningGate, primerPrompt, proposePrompt, run, verify, wins, write } from "../evolve/teach.mjs";
import { SPEC_TREE, intent } from "../evolve/tree.mjs";
import { BudgetExceeded } from "../lib/model.mjs";
import { BENCH, ROOT } from "../lib/common.mjs";

const fence = (s) => "```\n" + s + "\n```";
const SHORT = { words: { "send_it@Macro": "q", "trust_me_bro@Macro": "rq", "per_my_last_email@Macro": "z" }, rust: {} };

/** A scripted model. `proposals` are replied in turn; `knows` says which tasks it writes correctly, by table. */
function scripted(proposals, knows = () => true, { reply = 400, stopAt = Infinity } = {}) {
  let table = SHIPPED, calls = 0;
  const seen = [];
  return { seen, state: { mode: "scripted" }, async complete(prompt) {
    if (++calls > stopAt) throw new BudgetExceeded("stopped by the test");
    seen.push(prompt);
    if (prompt.startsWith("You are changing")) return { text: fence(JSON.stringify(proposals.shift())), tin: 1, tout: 1 };
    if (prompt.startsWith("Write the primer")) {
      table = [SHIPPED, ...[SHORT].map((c) => apply(SHIPPED, c))].find((t) => prompt.includes(write(SPEC_TREE, t)));
      return { text: `PRIMER ${JSON.stringify(table)}`, tin: 1, tout: 1 };
    }
    const t = TASKS.find((x) => prompt.includes(intent(x)));
    const src = write(t, table);
    return { text: fence(knows(t, table) ? src : "nope"), tin: src.length, tout: reply };
  } };
}

test("the grader accepts every task's own program, in the shipped words and in new ones", () => {
  for (const table of [SHIPPED, apply(SHIPPED, SHORT)]) for (const t of TASKS) assert.deepEqual(grade(write(t, table), t, table), { pass: true, why: "" }, t.name);
});

test("the grader refuses another task's program, a dropped step, a dropped owner check and an unmarked debt", () => {
  const [vault, lend] = TASKS;
  assert.equal(grade(write(lend, SHIPPED), vault, SHIPPED).pass, false);
  const src = write(vault, SHIPPED);
  for (const cut of [/^.*number_go_up!.*\n/m, /, has_one = owner/]) { assert.match(src, cut); assert.equal(grade(src.replace(cut, ""), vault, SHIPPED).pass, false, String(cut)); }
  const debt = write(lend, SHIPPED);
  assert.match(debt, /#\[iou\]/);
  assert.equal(grade(debt.replace("#[iou]", ""), lend, SHIPPED).pass, false);
  assert.equal(grade("", vault, SHIPPED).pass, false);
});

test("a comment or another error message does not fail an answer", () => {
  const lend = TASKS[1], src = write(lend, SHIPPED).replace('"not covered"', '"too much"').replace("    frame Market {", "    // the oracle\n    frame Market {");
  assert.match(src, /too much/);
  assert.match(src, /the oracle/);
  assert.equal(grade(src, lend, SHIPPED).pass, true);
  // One comment is part of the language: a function that moves money must say it.
  assert.equal(grade(src.replace("// not financial advice", ""), lend, SHIPPED).pass, false);
});

test("a proposal is refused for an unknown key, a word used twice, a keyword, a name in use, too much or nothing", () => {
  const refused = (c) => { try { return !meaningGate(apply(SHIPPED, c)).ok; } catch { return true; } };
  for (const c of [{ words: { "nope@Macro": "x" } }, { words: { "send_it@Macro": "q", "wen@Macro": "q" } }, { words: { "send_it@Macro": "fn" } }, { words: { "send_it@Macro": "amount" } }, { words: { "send_it@Macro": 3 } }, { rust: { nope: true } }, {}, null, { words: { "send_it@Macro": "send_it" } }]) assert.ok(refused(c), JSON.stringify(c));
  assert.throws(() => apply(SHIPPED, { rust: Object.fromEntries(["if", "else", ">", "true", "false", "init", "close", "Result<()>", "Ok(())"].map((k) => [k, true])) }), new RegExp(`at most ${MAX_CHANGES}`));
  assert.equal(meaningGate(apply(SHIPPED, SHORT)).ok, true);
});

test("no prompt before the exam holds a held-out task, and the exam holds only the primer and its task", () => {
  for (const p of [proposePrompt(SHIPPED, []), primerPrompt(SHIPPED)]) for (const t of TASKS) assert.ok(!p.includes(intent(t)) && !p.includes(write(t, SHIPPED)), t.name);
  assert.ok(examPrompt("PRIMER", TASKS[0]).startsWith("PRIMER\n\n---\nTask: "));
  assert.doesNotMatch(examPrompt("PRIMER", TASKS[0]), /stealth_launch|lock_in|send_it/);
});

test("three generations: one refused by the compiler then shipped, one that loses, one with nothing valid", async () => {
  const client = scripted([{ words: { "send_it@Macro": "fn" } }, SHORT, { words: { "wen@Macro": "w" } }, {}, {}, {}]);
  // The third proposal changes a word no task uses: same tokens, so it cannot beat its parent.
  const r = await run({ client, generations: 3 });
  assert.deepEqual(r.links.map((l) => l.shipped), [true, true, false, false]);
  assert.deepEqual(r.links[1].proposals.map((p) => p.ok), [false, true]);
  assert.match(r.links[2].reason, /did not beat its parent/);
  assert.equal(r.links[3].exam, null);
  assert.deepEqual(r.links[3].table, r.links[1].table);
  assert.ok(client.seen.some((p) => p.includes("Rejected so far")));
  const file = JSON.parse(JSON.stringify(r));
  assert.deepEqual(verify(file), { ok: true, bad: [] });
  // Any edit to the history is found: a grade, a score resealed by hand, a dropped link.
  const edit = (f) => { const c = structuredClone(file); f(c); return verify(c).ok; };
  assert.equal(edit((c) => { c.links[1].exam.rows[0].pass = false; }), false);
  assert.equal(edit((c) => { c.links[2].shipped = true; }), false);
  assert.equal(edit((c) => { c.links.splice(1, 1); }), false);
  assert.equal(edit((c) => { c.links = []; }), false);
});

test("a shorter language that teaches worse does not ship", async () => {
  const r = await run({ client: scripted([SHORT], (t, table) => table === SHIPPED || t.name !== "lend"), generations: 1 });
  assert.equal(r.links[1].exam.score.passed, TASKS.length - 1);
  assert.equal(r.links[1].shipped, false);
  assert.deepEqual(r.links[1].table, SHIPPED);
  assert.equal(wins({ passed: 0, perThousand: 0 }, { passed: 0, perThousand: 0 }), false);
});

test("a stop at the budget keeps the finished links and says so", async () => {
  const r = await run({ client: scripted([SHORT], undefined, { stopAt: 9 }), generations: 3 });
  assert.equal(r.links.length, 1);
  assert.match(r.stopped, /stopped/);
  assert.equal(verify(r).ok, true);
});

test("without --live and a key nothing runs and no file is written", () => {
  const files = () => readdirSync(`${BENCH}/generations`).length, before = files();
  const env = { ...process.env }; delete env.AI_GATEWAY_API_KEY; delete env.ANTHROPIC_API_KEY;
  const r = spawnSync("node", ["bench/evolve/teach.mjs", "run", "--live"], { cwd: ROOT, env, encoding: "utf8" });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /nothing ran and nothing was written/);
  assert.equal(files(), before);
});
