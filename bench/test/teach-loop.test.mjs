// The teaching loop's own tests: the tasks, the gate, the graders, and that ledger.json is what the raw answers give.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { V0, CORPUS, REFS, TASKS, BROKEN, HERE, compile, facts, gate, gradeAnswer, lex, print, canonical, read, drifted, derived, accepts, judge, leanGate, reviewed } from "../teach/lib.mjs";
import { parseProposal, build } from "../teach/loop.mjs";

const answer = (f) => TASKS.map((t) => `### ${t}\n\n\`\`\`\n${f(t)}\n\`\`\``).join("\n\n");
const solved = (g) => Object.values(g.rows).filter((r) => r.solved).length;

test("nothing the protocol froze has changed without an amendment", () => {
  assert.deepEqual(drifted(), []);
});
test("the canonical layout is stable and keeps every token", () => {
  for (const { src } of CORPUS) { assert.equal(canonical(src), src); assert.deepEqual(JSON.stringify(lex(print(lex(src)))), JSON.stringify(lex(src))); }
});
test("the reference answers solve every task, and the second counter agrees with the expected readings", () => {
  const g = gradeAnswer(answer((t) => REFS[t]), V0);
  assert.equal(solved(g), 8, JSON.stringify(g));
  const ts = answer((t) => `${compile(REFS[t]).out.ts.replace(/^0\n/, "").replace("export function count(", "function counter(")}\nexport const meta = ${JSON.stringify(facts(REFS[t]))};\nexport const count = (text: string, today: string) => [...counter(text, { today })];`);
  assert.equal(solved(gradeAnswer(ts, null)), 8, JSON.stringify(gradeAnswer(ts, null)));
});
test("wrong answers fail for the right reason", () => {
  const bad = { POTHOLES: ["opened_at", "opened"], LATEFERRY: [">= 15", "> 15"], GRAINCARS: ["friday", "saturday"], SOLARGEN: ["still_filling 1", "still_filling 0"], FREEZES: ["Personal use only.", "Personal use."], RECALLS: ["row_limit 5000;", ""], TOLLREV: ["decimals 2", "decimals 1"], BIGQUAKES: ["over 3 months", "over 2 months"] };
  const g = gradeAnswer(answer((t) => { assert.ok(REFS[t].includes(bad[t][0]), t); return REFS[t].replace(...bad[t]); }), V0);
  assert.equal(solved(g), 0, JSON.stringify(g));
});
test("the gate refuses a version that loses, bends or hides something", () => {
  assert.ok(gate({ code: V0, kind: "syntax", theorems: [] }).ok);
  const no = (code, re) => { const g = gate({ code, kind: "syntax", lean: null, theorems: [] }); assert.ok(!g.ok); assert.match(g.fails.join("\n"), re); };
  no('function contract(b) { return b.replace(/grade \\w+;/, ""); } function expand(t) { return t; }', /round trip/);
  no('function contract(b) { return b.replace(/decimals 0;\\n/, ""); } function expand(t) { return /decimals/.test(t) ? t : t.replace(/( *)grade/, "$1decimals 0;\\n$1grade"); }', /Lean/);
  no("function contract(b) { return process.env.HOME; } function expand(t) { return t; }", /process is not defined/);
  no("nonsense(", /does not load/);
  assert.equal(BROKEN.filter((b) => compile(b.src).ok).length, 0);
  assert.deepEqual(derived('version 1 from "2026-01-01" ;', "v1 2026-01-01"), []);
  assert.deepEqual(derived('version 1 from "2026-01-01" ;', "v 20260101"), ["2026-01-01", "1"]);
});
test("a literal hidden inside another one still counts as left out", () => {
  const code = `function contract(b) { return b.replace(/unit "(\\w+)" "\\1s";/, 'unit "$1s";'); }
function expand(t) { return t.replace(/unit "(\\w+)s";/, 'unit "$1" "$1s";'); }`;
  assert.deepEqual(derived('unit "claim" "claims";', 'unit "claims";'), ["claim"]);
  assert.deepEqual(derived('sum over 53 "of 53";', "of 53"), ["53"]);
  const g = gate({ code, kind: "syntax", lean: null, theorems: [] });
  assert.ok(!g.ok && g.construct, JSON.stringify(g));
  assert.match(g.fails.join(), /Lean/);
});
test("a Lean file nobody has read cannot touch this machine", () => {
  const spot = mkdtempSync(join(homedir(), ".teach-box-")), mark = join(spot, "mark");
  try {
    // A true theorem beside a command that writes a file, reads the environment and lists the home folder.
    const q = JSON.stringify, seen = (x) => `#eval show IO Unit from do\n  ${x}\n`;
    const bad = `theorem T.ok : 1 = 1 := rfl\n#eval show IO Unit from do\n  try IO.FS.writeFile ${q(mark)} "x" catch _ => pure ()\n`;
    const g = leanGate(bad, ["T.ok"]);
    assert.ok(!existsSync(mark), "it wrote outside its box");
    const box = spawnSync("bwrap", ["--ro-bind", "/", "/", "--unshare-all", "true"]).status === 0;
    if (!box) { assert.ok(!g.ok); assert.match(g.why, /bubblewrap/); return; }
    assert.ok(g.ok, JSON.stringify(g));
    process.env.TEACH_SECRET = "leak";
    const look = leanGate(`${seen('IO.println s!"env {(← IO.getEnv "TEACH_SECRET").isSome}"')}${seen(`IO.println s!"home {← System.FilePath.pathExists ${q(spot)}}"`)}theorem T.no : 1 = 2 := rfl\n`, ["T.no"]);
    assert.ok(!look.ok); assert.match(look.detail, /env false/); assert.match(look.detail, /home false/);
  } finally { delete process.env.TEACH_SECRET; rmSync(spot, { recursive: true, force: true }); }
  assert.ok(!leanGate("theorem T.ok : 1 = 1 := rfl", ["T.ok;#eval"]).ok);
});
test("the proofs that ran without a box are exactly the two that were read", () => {
  for (const run of ["g2a", "g3a"]) { const p = parseProposal(read(`runs/${run}/proposal.raw.md`)); assert.ok(reviewed(p.lean, p.theorems), run); assert.ok(!reviewed(p.lean + " ", p.theorems)); }
});
test("a rule that says the wrong adjustment is not solved", () => {
  const g = gradeAnswer(answer((t) => REFS[t].replace("not seasonally_adjusted;", "seasonally_adjusted;")), V0);
  assert.equal(solved(g), 0, JSON.stringify(g));
});
test("the acceptance rule, at its edge and on exact totals", () => {
  const s = (solved, programTokens) => ({ solved, of: 16, programTokens, tokensPerSolved: +(programTokens / solved).toFixed(1) });
  assert.ok(accepts(s(16, 980), s(16, 1000), 0.02));
  assert.ok(!accepts(s(16, 981), s(16, 1001), 0.02), "1.998% is not 2%, though the rounded figures say so");
  assert.ok(!accepts(s(15, 500), s(16, 1000), 0.02) && !accepts(s(0, 100), s(0, 100), 0.02));
  const P = { primerTokenCap: 2000, learners: 2, margin: 0.02 }, j = (primerTokens, answers) => judge({ primerTokens, answers, score: s(16, 900), parent: s(16, 1000) }, P).verdict;
  assert.deepEqual([j(null, 0), j(2001, 0), j(2001, 2), j(2000, 1), j(2000, 2)], ["pending", "rejected", "rejected", "pending", "accepted"]);
});
test("a proposal's parts are read from its raw text", () => {
  const p = parseProposal("NAME: a\nKIND: construct\nCHANGE: b\nWHY: c\nNOTES: d\n- T: e\nTHEOREMS: X.y Z.w\n```js\ncode\n```\n```lean\nproof\n```\n");
  assert.deepEqual(parseProposal("NAME: a\nTHEOREMS: X.y\n```javascript\ncode\n```\n").theorems, ["X.y"]);
  assert.deepEqual(p, { name: "a", kind: "construct", change: "b", why: "c", notes: "d\n- T: e", theorems: ["X.y", "Z.w"], code: "code\n", lean: "proof" });
});
test("the ledger is what the raw answers give", { skip: readdirSync(HERE).includes("ledger.json") ? false : "no run yet" }, () => {
  assert.equal(JSON.stringify(build().out, null, 2) + "\n", readFileSync(HERE + "ledger.json", "utf8"));
});
