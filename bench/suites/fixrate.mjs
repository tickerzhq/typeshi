// One-try fix rate: the model sees the broken program and typeshi's own error text, nothing else (no
// `typeshi explain`, no docs, no retry), and must return a program that passes `typeshi check` with the
// same functions. Tasks: tests/fixtures errors plus the eight docs/exploits cases.
// The grader is validated with no model first: it must accept reference fixes and reject the broken
// original and an empty file. That part runs for real even in a dry run.
import { readFileSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, BENCH, sh, typeshiBin } from "../lib/common.mjs";
import { createClient, codeOf, BudgetExceeded } from "../lib/model.mjs";

const FIXTURES = ["rug", "open_vault", "edit_a_print", "no_disclaimer", "friday", "mixed_units"];
const EXPLOITS = ["candy-machine", "cashio", "crema", "loopscale", "moonwell", "morpho-paxg", "qubit", "wormhole"];
const fnNames = (s) => [...s.matchAll(/\bfn\s+(\w+)/g)].map((m) => m[1]).sort().join(",");

export function tasks() {
  return [...FIXTURES.map((n) => ({ id: `fixture/${n}`, path: `tests/fixtures/${n}.shi`, solution: existsSync(join(BENCH, "tasks/fix", `${n}.solution.shi`)) ? `bench/tasks/fix/${n}.solution.shi` : null })),
    ...EXPLOITS.map((n) => ({ id: `exploit/${n}`, path: `docs/exploits/${n}.shi`, solution: null }))];
}

export function grade(original, candidate) {
  const dir = mkdtempSync(join(tmpdir(), "bench-"));
  const f = join(dir, "x.shi");
  writeFileSync(f, candidate);
  const r = sh(typeshiBin(), ["check", f]);
  const sameFns = fnNames(candidate) === fnNames(original);
  const big = candidate.trim().length >= original.trim().length * 0.4;
  return { pass: r.ok && sameFns && big, checkOk: r.ok, sameFns, big };
}

export async function fixrate(opts = {}) {
  const client = createClient(opts);
  const ts = tasks();
  // grader validation, real
  const validation = ts.map((t) => {
    const orig = readFileSync(join(ROOT, t.path), "utf8");
    return { id: t.id, rejectsBroken: !grade(orig, orig).pass, rejectsEmpty: !grade(orig, "").pass, acceptsReference: t.solution ? grade(orig, readFileSync(join(ROOT, t.solution), "utf8")).pass : null };
  });
  const graderValid = validation.every((v) => v.rejectsBroken && v.rejectsEmpty && v.acceptsReference !== false);
  const rows = [];
  try {
    for (const t of ts) {
      const orig = readFileSync(join(ROOT, t.path), "utf8");
      const msg = sh(typeshiBin(), ["check", t.path]);
      const message = (msg.err + "\n" + msg.out).split("\n").filter((l) => !/^(skill issue|ngmi|wagmi|these guard)/.test(l)).join("\n").trim();
      if (client.state.mode !== "live") { rows.push({ id: t.id, pass: null }); continue; }
      const prompt = `This typeshi program does not compile.\n\n${orig}\n\nCompiler output:\n${message}\n\nReturn the whole fixed program in one fenced block. Keep every function. Do not explain.`;
      const r = await client.complete(prompt);
      const g = grade(orig, codeOf(r.text));
      rows.push({ id: t.id, pass: g.pass, ...g, tin: r.tin, tout: r.tout });
    }
  } catch (e) { if (!(e instanceof BudgetExceeded)) throw e; rows.push({ stopped: e.message }); }
  const done = rows.filter((r) => r.pass !== null && r.pass !== undefined);
  return {
    mode: client.state.mode, model: client.state.model, spend: client.state,
    summary: { tasks: ts.length, graderValid, fixedOnFirstTry: client.state.mode === "live" ? done.filter((r) => r.pass).length : null, attempted: done.length },
    graderValidation: validation, rows,
    comparators: ["rust", "typescript", "solidity", "lean", "dafny", "verus"].map((l) => ({ lang: l, status: "not run", reason: "no error-message corpus built for this language yet" })),
  };
}
