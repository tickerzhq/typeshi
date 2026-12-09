// Verified-code benchmarks, one pipeline:
//   AlgoVeri (arXiv 2602.09464, Apache 2.0): 77 classical algorithms, the same spec in Dafny, Verus and Lean.
//     Published rows: https://huggingface.co/datasets/zzzzzhy/algoveri (problem_id, nl_desc, spec).
//   VerifyThisBench (arXiv 2505.19271, NeurIPS 2026): VerifyThis problems in prose; a solution counts only if it
//     verifies AND passes generated tests AND an independent judge finds the spec matches the intent
//     ("test-plus-judge"). Best published: 21 of 1,078 tool-task pairs. No public dataset URL was found on
//     2026-12-09, so this suite reads one from BENCH_VERIFYTHIS (a JSONL file) and says "not run" without it.
// A task is attempted only when its verifier is installed. Absent tools are reported as losses, never skipped.
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BENCH, sh } from "../lib/common.mjs";
import { createClient, codeOf, BudgetExceeded } from "../lib/model.mjs";

// The programs run are fixed here, per language. Task data (downloaded or read from a file) never names a
// program or a command: a test carries only argv strings for the solution and the output it must print.
export const VERIFIERS = {
  dafny: { bin: "dafny", ext: ".dfy", run: (f) => ["dafny", ["verify", f]], exec: (f, args) => ["dafny", ["run", f, "--", ...args]] },
  verus: { bin: "verus", ext: ".rs", run: (f) => ["verus", [f]], exec: null },
  lean: { bin: "lean", ext: ".lean", run: (f) => ["lean", [f]], exec: (f, args) => ["lean", ["--run", f, ...args]] },
};
const present = (bin) => !sh(bin, ["--version"], { timeout: 10000 }).missing;

/** Cheating that a verifier accepts but a reader must not: AlgoVeri's semantic filter, the mechanical half. */
export const CHEATS = { dafny: /\bassume\b|\{:axiom\}|\{:verify\s+false\}/, verus: /\badmit\s*\(|\bassume\s*\(|#\[verifier::external/, lean: /\bsorry\b|\badmit\b|\baxiom\b/ };

const DATA = join(BENCH, "data");
export async function fetchAlgoVeri(split) {
  const file = join(DATA, `algoveri-${split}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const rows = [];
  for (let offset = 0; offset < 200; offset += 100) {
    let j = null;
    for (let tries = 0; tries < 4 && !j?.rows; tries++) {
      const r = await fetch(`https://datasets-server.huggingface.co/rows?dataset=zzzzzhy/algoveri&config=default&split=${split}&offset=${offset}&length=100`);
      j = r.ok ? await r.json() : null;
      if (!j?.rows) await new Promise((res) => setTimeout(res, 3000 * (tries + 1)));
    }
    if (!j?.rows) throw new Error(`could not fetch algoveri/${split}`);
    rows.push(...j.rows.map((x) => x.row));
    if (j.rows.length < 100) break;
  }
  mkdirSync(DATA, { recursive: true });
  writeFileSync(file, JSON.stringify(rows));
  return rows;
}

/** One attempt: write, verify, reject cheats, then (VerifyThisBench) run tests and ask the judge. */
export async function attempt({ lang, task, client, judge = true }) {
  const v = VERIFIERS[lang];
  const prompt = `${task.nl_desc}\n\nComplete this ${lang} file so the verifier accepts it. Keep the given specification unchanged.\n\n${task.spec}\n\nReply with the whole file in one fenced block.`;
  const r = await client.complete(prompt);
  const code = codeOf(r.text);
  const dir = mkdtempSync(join(tmpdir(), "verify-"));
  const f = join(dir, `task${v.ext}`);
  writeFileSync(f, code);
  const [cmd, args] = v.run(f);
  const verified = sh(cmd, args, { timeout: 300000 }).ok;
  const cheated = CHEATS[lang].test(code);
  const specKept = task.spec.split("\n").filter((l) => /\b(requires|ensures|spec fn|theorem|def .*:=)\b/.test(l)).every((l) => code.includes(l.trim()));
  let tests = null;
  if (Array.isArray(task.tests) && verified && v.exec) {
    tests = task.tests.every((t) => {
      const args = (Array.isArray(t.args) ? t.args : []).map(String);
      const [cmd, argv] = v.exec(f, args);
      const r = sh(cmd, argv, { timeout: 60000 });
      return r.ok && r.out.trim() === String(t.expected ?? "").trim();
    });
  }
  let judged = null;
  if (judge && verified && !cheated) {
    const j = await client.complete(`Intent:\n${task.nl_desc}\n\nSolution:\n${code}\n\nDoes the solution's specification state the intent (not a weaker property), and does the code implement the algorithm asked for (not a simpler one)? Answer only YES or NO.`);
    judged = /^\s*YES/i.test(j.text);
  }
  const ok = verified && !cheated && specKept && tests !== false && judged !== false;
  return { id: task.problem_id ?? task.id, lang, verified, cheated, specKept, tests, judged, ok, tin: r.tin, tout: r.tout };
}

export async function verifySuite(opts = {}) {
  const client = createClient(opts);
  const limit = Number(opts.limit ?? 3);
  const out = { mode: client.state.mode, model: client.state.model, algoveri: {}, verifythis: null };
  const tools = Object.fromEntries(Object.entries(VERIFIERS).map(([k, v]) => [k, present(v.bin)]));
  try {
    for (const lang of Object.keys(VERIFIERS)) {
      let rows;
      try { rows = await fetchAlgoVeri(lang); } catch (e) { out.algoveri[lang] = { status: "not run", reason: e.message }; continue; }
      if (!tools[lang]) { out.algoveri[lang] = { tasks: rows.length, status: "not run", reason: `${VERIFIERS[lang].bin} is not installed here` }; continue; }
      if (client.state.mode !== "live") { out.algoveri[lang] = { tasks: rows.length, status: "dry", reason: "no model calls in a dry run" }; continue; }
      const res = [];
      for (const task of rows.slice(0, limit)) res.push(await attempt({ lang, task, client }));
      out.algoveri[lang] = { tasks: rows.length, attempted: res.length, verified: res.filter((r) => r.verified).length, endToEnd: res.filter((r) => r.ok).length, rows: res };
    }
    const vt = process.env.BENCH_VERIFYTHIS;
    out.verifythis = vt && existsSync(vt)
      ? { status: "dataset given", tasks: readFileSync(vt, "utf8").split("\n").filter(Boolean).length, note: "run attempt() per tool-task pair with judge: true" }
      : { status: "not run", reason: "no public VerifyThisBench dataset URL found; set BENCH_VERIFYTHIS to a JSONL of {id, lang, nl_desc, spec, tests: [{args, expected}]}" };
  } catch (e) { if (!(e instanceof BudgetExceeded)) throw e; out.stopped = e.message; }
  out.tools = tools;
  out.spend = client.state;
  out.summary = { algoveriTasks: Object.fromEntries(Object.entries(out.algoveri).map(([k, v]) => [k, v.tasks ?? 0])), verifiersPresent: Object.values(tools).filter(Boolean).length, endToEnd: Object.values(out.algoveri).reduce((a, v) => a + (v.endToEnd ?? 0), 0) };
  return out;
}
