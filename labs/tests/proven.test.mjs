import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {load, run} from "../engine/x86.mjs";
import {proven, description} from "../app/content/proven.ts";

const data = JSON.parse(readFileSync("public/proven.json", "utf8"));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const text = (s) => new TextEncoder().encode(s);
const first = Buffer.from(data.program, "base64");
const program = (d) => {
  const bytes = new Uint8Array(first);
  for (const [i, b] of d.changes) bytes[i] = b;
  return bytes;
};
const count = (day, file) => Number(run(load(program(data.days.find((d) => d.day === day))), text(file)).printed);

test("the page holds the programs, rows and words that lean/proven recorded", () => {
  const lines = readFileSync("../lean/proven/counts.tsv", "utf8").trim().split("\n").map((l) => l.split("\t")).filter((l) => l[1] === "files/october.csv");
  assert.equal(data.days.length, 31);
  data.days.forEach((d, i) => {
    const [name, , sentence, , hash, certificate, printed] = lines[i];
    assert.deepEqual([d.day, d.sentence, d.sha256, d.certificate, String(d.printed)], [name, sentence, hash, certificate, printed]);
    assert.equal(sha(program(d)), hash, name);
  });
  assert.equal(data.rows, readFileSync("../lean/proven/files/october.csv", "utf8"));
  assert.deepEqual(data.tests, JSON.parse(readFileSync("../lean/proven/differential.json", "utf8")).agreed);
  assert.deepEqual(data.refusals, JSON.parse(readFileSync("../lean/proven/refusals.json", "utf8")));
});

test("in the page's interpreter every program prints what it printed on a real processor, the published count", () => {
  const published = JSON.parse(readFileSync("../site/public/recount/perm.json", "utf8")).reported;
  data.days.forEach((d, i) => {
    assert.equal(d.day, published[i].period);
    assert.equal(count(d.day, data.rows), d.printed, d.day);
    assert.equal(d.printed, published[i].value, d.day);
  });
});

test("a changed file changes the count", () => {
  const day = "2026-10-06", was = count(day, data.rows);
  assert.equal(count(day, data.rows.replace("\n2026-10-06", "\n2026-10-07")), was - 1);
  assert.equal(count("2026-10-07", data.rows.replace("\n2026-10-06", "\n2026-10-07")), count("2026-10-07", data.rows) + 1);
  assert.equal(count(day, data.rows.replace("filingdate", "date")), -1);
  assert.equal(count(day, ""), -1);
  assert.equal(count(day, 'x,"FilingDate"\n"a,b",2026-10-06\n,"2026-10-06T1"\n2026-10-06,\n\u00e9,2026-10-06'), 3);
});

test("a failed read never becomes a count", () => {
  const day = data.refusals.day, of = load(program(data.days.find((d) => d.day === day)));
  const rows = data.rows.slice(0, 400), whole = run(of, text(rows));
  assert.equal(whole.status, 0);
  for (let failAt = 1; failAt <= rows.length + 1; failAt++) {
    const {printed, status, read} = run(of, text(rows), {failAt});
    assert.deepEqual([printed, status, read], ["", 1, failAt - 1]);
  }
  assert.deepEqual(run(of, text(rows), {failAt: rows.length + 2}), whole);
});

// Linux refuses to read a folder, so every read fails. Only a Linux machine with this processor can run it.
if (process.platform === "linux" && process.arch === "x64") test("on a real processor a failed read ends the program with nothing printed", () => {
  const folder = mkdtempSync(tmpdir() + "/proven-");
  try {
    writeFileSync(folder + "/count", program(data.days.find((d) => d.day === data.refusals.day)), {mode: 0o755});
    const at = openSync(folder, "r");
    const {status, stdout} = spawnSync(folder + "/count", {stdio: [at, "pipe", "pipe"], timeout: 10000});
    closeSync(at);
    assert.deepEqual([status, String(stdout)], [1, ""]);
    const good = spawnSync(folder + "/count", {input: data.rows, timeout: 10000});
    assert.deepEqual([good.status, String(good.stdout)], [0, data.days.find((d) => d.day === data.refusals.day).printed + "\n"]);
  } finally {
    rmSync(folder, {recursive: true});
  }
});

// The same made-up files as tests/prove.rs, whose printed numbers come from a real processor.
test("the interpreter agrees with the processor on made-up files", () => {
  const cases = JSON.parse(readFileSync("../lean/proven/cases.json", "utf8")).filter((c) => c.limit === null);
  assert.ok(cases.length > 100);
  // The page has October's programs, so the files' December days move to October.
  for (const c of cases) assert.equal(count(c.day.replace("-12-", "-10-"), c.file.replace(/(2026["-]*)12(?="*-)/g, (_, year) => year + "10")), c.printed, JSON.stringify(c));
});

test("Lean refused every break and accepted the control, and the page says it is a recording", () => {
  const [control, ...breaks] = data.refusals.breaks;
  assert.deepEqual([control.name, control.accepted, control.exit], ["control", true, 0]);
  assert.deepEqual(breaks.map((b) => b.name), ["rule", "program", "answer", "limit", "hole"]);
  for (const b of breaks) assert.ok(!b.accepted && b.said.length > 40, b.name);
  // Lean itself accepts a promise. The check refuses it, because the axioms then name sorryAx.
  assert.match(breaks[4].said, /sorryAx/);
  assert.deepEqual(breaks.map((b) => b.exit), [1, 1, 1, 1, 0]);
  const page = readFileSync("app/proven/Counter.tsx", "utf8");
  // So the page may say that Lean refused only the four that end with an error.
  assert.match(page, /said\.exit \? "Lean refused it\." : "The check refused it\. Lean did not\."/);
  assert.match(page, /recorded from Lean \{data\.refusals\.lean\}/);
  assert.match(page, /This page does not run Lean\./);
});

test("the page says what was tested, what a failed read does and what is assumed", () => {
  const words = proven.map((b) => b.p ?? "").join("\n"), {days, limits, questions, numbers} = data.tests;
  const n = (x) => x.toLocaleString("en-US");
  assert.ok(words.includes(`On ${n(days + limits)} made-up files the programs printed what typeshi’s own counter gives.`));
  assert.ok(words.includes(`On ${n(questions + numbers)} more, with questions typeshi cannot ask yet`));
  assert.match(words, /a read fails, and it prints nothing and ends with status 1/);
  assert.match(words, /assumes that writing the answer works/);
});

// A button that turns itself off with the disabled attribute drops the keyboard's place on the page.
test("no button on the page disables itself", () => {
  assert.doesNotMatch(readFileSync("app/proven/Counter.tsx", "utf8"), /\sdisabled[=\s>]/);
});

test("the page stays out of search until it is reviewed, and its words are plain", () => {
  assert.match(readFileSync("app/proven/page.tsx", "utf8"), /robots: \{index: false, follow: false\}/);
  for (const path of ["public/sitemap.xml", "app/content/pages.ts", "app/content/llms.ts", "app/Search.tsx"])
    assert.doesNotMatch(readFileSync(path, "utf8"), /\/proven\b/, path);
  assert.doesNotMatch(JSON.stringify(proven) + description + readFileSync("app/proven/Counter.tsx", "utf8").replace(/!==?|![a-z]+\b|\)!;|\)!|current!/g, ""), /[\u2013\u2014]|[a-z]!/);
});

test("the interpreter stops on what it does not know", () => {
  const bytes = program(data.days[0]);
  assert.throws(() => load(bytes.subarray(4)), /not a Linux program/);
  const wrong = bytes.slice();
  wrong[0xb0] = 0xcc;
  assert.throws(() => load(wrong), /does not know, at byte 176/);
});
