// The gate, the graders and the score of the teaching loop. Nothing here calls a model.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, rmSync, realpathSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { encode } from "../../site/node_modules/gpt-tokenizer/esm/encoding/o200k_base.js";

export const HERE = new URL("./", import.meta.url).pathname;
export const ROOT = join(HERE, "../../");
const BIN = process.env.TYPESHI_BIN ?? join(ROOT, "target/release/typeshi");
export const read = (p) => readFileSync(join(HERE, p), "utf8");
export const sha = (s) => createHash("sha256").update(s).digest("hex");
/** Tokens a model reads or writes: o200k_base, as in bench/native. Text that looks like a control token counts as text. */
export const tokens = (s) => encode(s, { disallowedSpecial: new Set() }).length;
const LANG = read("lang.js");
const lang = vm.runInNewContext(`${LANG}\n;({ lex, print, tree, untree })`);
export const { lex, print, tree } = lang;
export const canonical = (src) => print(lex(src));

/** Version 0: today's typeshi, unchanged. */
export const V0 = "function contract(base) { return base; }\nfunction expand(text) { return text; }\n";

/** A version's module, run with no access to node. Only strings cross the boundary. */
export function version(code) {
  const ctx = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(`${LANG}\n${code}\n;if (typeof contract !== "function" || typeof expand !== "function") throw new Error("the module must define contract and expand");`, ctx, { timeout: 2000 });
  // The text goes in as a value, never as part of the code.
  const script = (f) => new vm.Script(`(() => { try { const r = ${f}(__text); return JSON.stringify(typeof r === "string" ? { ok: r } : { err: "${f} did not return a string" }); } catch (e) { return JSON.stringify({ err: String(e && e.message || e) }); } })()`);
  const call = (run) => (s) => {
    ctx.__text = String(s);
    const r = JSON.parse(run.runInContext(ctx, { timeout: 2000 }));
    if (r.err !== undefined) throw new Error(r.err);
    return r.ok;
  };
  return { contract: call(script("contract")), expand: call(script("expand")) };
}

const tmp = (f) => { const d = mkdtempSync(join(tmpdir(), "teach-")); try { return f(d); } finally { rmSync(d, { recursive: true, force: true }); } };
const run = (args, cwd) => { const r = spawnSync(BIN, args, { encoding: "utf8", cwd }); if (r.error) throw new Error(`build the compiler first: cargo build --release (${r.error.message})`); return r; };

/** Everything the compiler says about one base program: every target when it holds, the error codes when it doesn't. */
export function compile(src) {
  return tmp((d) => {
    writeFileSync(join(d, "lib.shi"), src);
    const c = run(["check", "lib.shi", "--json"], d);
    const errors = c.stdout.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((x) => x?.severity === "error");
    if (c.status !== 0) return { ok: false, codes: errors.map((e) => e.code ?? e.message).sort(), first: errors[0]?.message ?? c.stderr.trim().split("\n")[0] };
    const emit = (t) => { const r = run(["rule", "lib.shi", "--emit", t], d); return `${r.status}\n${r.stdout}`; };
    return { ok: true, out: Object.fromEntries(["json", "hash", "bindings", "code-hash", "text", "ts", "anchor", "manifest"].map((t) => [t, emit(t)])) };
  });
}
function count(src, file, today) {
  return tmp((d) => {
    writeFileSync(join(d, "lib.shi"), src);
    const r = run(["count", "lib.shi", file, "--today", today, "--json"], d);
    if (r.status !== 0) throw new Error(r.stderr.trim().split("\n")[0]);
    return r.stdout.trim().split("\n").filter(Boolean).map((l) => { const o = JSON.parse(l); return [o.period, Number(o.value)]; });
  });
}

export const CORPUS = ["rules/layoffs.shi", "rules/hours70.shi", "rules/cpi.shi", "rules/corecpi.shi", "rules/jobs.shi", "rules/unemp.shi", "examples/vintage/jobs_first.shi", "examples/vintage/jobs_as_of.shi", "site/public/recount/strpa.shi", "site/public/recount/perm.shi"]
  .map((f) => ({ name: f, src: canonical(readFileSync(join(ROOT, f), "utf8")) }));
export const TASKS = Object.keys(JSON.parse(read("tasks/expected.json")));
const EXPECTED = JSON.parse(read("tasks/expected.json"));
export const REFS = Object.fromEntries(TASKS.map((t) => [t, canonical(read(`tasks/refs/${t}.shi`))]));
/** Broken programs: each version must still have them refused for the same reason. */
export const BROKEN = [
  ["the words name another week end", 0, "The week ends Saturday", "The week ends Sunday"],
  ["a market on a source without clean rights", 0, "rights clean", "rights blocked"],
  ["a missing unit", 0, 'unit "claim" "claims" ;', ""],
  ["a sum that closes on another member count", 0, "open until all 53 in", "open until all 52 in"],
  ["the words leave out the bar", 1, ">= 70", ">= 71"],
  ["the words leave out the window", 1, "over 7 days", "over 8 days"],
  ["a count of rows with decimals", 8, "decimals 0", "decimals 2"],
  ["a vintage a market cannot settle on", 6, "vintage first_published", "vintage latest"],
].map(([why, i, a, b]) => {
  const src = CORPUS[i].src.replace(/ ;/g, ";"), from = a.replace(/ ;/g, ";");
  if (!src.includes(from)) throw new Error(`broken program "${why}" does not apply`);
  return { name: why, src: canonical(src.replace(from, b)) };
});

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Literals of the base program the version's text does not carry word for word. Any means the change derives something. */
export function derived(base, text) {
  const missing = [], lits = [];
  for (const k of lex(base)) if (k.t === "str" || k.t === "num") lits.push({ num: k.t === "num", v: k.t === "str" ? k.v.slice(1, -1) : k.v });
  // Strings before numbers and longest first, each taking its own place in the text, so none is found inside another.
  lits.sort((a, b) => a.num - b.num || b.v.length - a.v.length);
  for (const { num, v } of lits) {
    if (v === "") continue;
    const at = num ? text.search(new RegExp(`(?<![\\d.])${v.replace(".", "\\.")}(?![\\d])`)) : text.indexOf(v);
    if (at < 0) { if (!missing.includes(v)) missing.push(v); } else text = `${text.slice(0, at)}\0${text.slice(at + v.length)}`;
  }
  return missing;
}

/** Theorem names and file of the two proofs that passed, read by a person's agent: definitions and theorems, no command that runs. */
const REVIEWED = new Set(["c6a01b5d74d1ba8630a74ac96a5e1d447d2c7c18cda98f46d5ac58cbc8231bea", "ab0e9e6b2f19cdd25119790dfeda8c8d90336c2aa718c80ca38a110b9de6cb58"]);
export const reviewed = (lean, theorems) => REVIEWED.has(sha(`${theorems.join(" ")}\n${lean}`));

/**
 * Checking a Lean file runs it: `#eval` can write files and start programs. So a file nobody has read runs in bubblewrap,
 * with no network, no environment, no home and no repository in view, and only its own temp folder to write to.
 */
function boxed(d, cmd, args) {
  const at = spawnSync(process.env.LEAN ?? "lean", ["--print-prefix"], { encoding: "utf8" });
  if (at.error || at.status) throw new Error("Lean is not installed");
  const lean = realpathSync(at.stdout.trim()), bin = realpathSync(BIN), box = realpathSync(d);
  const seen = ["/usr", "/bin", "/lib", "/lib64"].flatMap((p) => ["--ro-bind-try", p, p]);
  const argv = ["--unshare-all", "--die-with-parent", "--new-session", "--clearenv", "--setenv", "PATH", `${lean}/bin:/usr/bin:/bin`, "--setenv", "LEAN", `${lean}/bin/lean`,
    ...seen, "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp", "--ro-bind", lean, lean, "--ro-bind", bin, "/typeshi", "--bind", box, box, "--chdir", box, "--", cmd === "lean" ? `${lean}/bin/lean` : "/typeshi", ...args];
  const r = spawnSync("bwrap", argv, { encoding: "utf8", timeout: 120_000, killSignal: "SIGKILL" });
  if (r.error?.code === "ENOENT" || /^bwrap: /m.test(r.stderr ?? "")) throw new Error("a Lean file nobody has read runs only in bubblewrap, and it did not start here");
  if (r.error) throw new Error(`Lean was stopped: ${r.error.message}`);
  return r;
}

/** Lean, through the proof gate of `typeshi evolve`: no warning, and only the standard axioms. */
export function leanGate(lean, theorems) {
  if (!lean) return { ok: false, why: "a construct needs a Lean file, and none was given" };
  if (!theorems.length) return { ok: false, why: "no theorem was named" };
  if (!theorems.every((t) => /^[\p{L}_][\p{L}\p{N}_'.]*$/u.test(t))) return { ok: false, why: "a theorem's name is not a name" };
  const known = reviewed(lean, theorems);
  return tmp((d) => {
    mkdirSync(join(d, "proposals/0001-change"), { recursive: true });
    writeFileSync(join(d, "Change.lean"), lean);
    writeFileSync(join(d, "proposals/0001-change/proposal"), `proposal 0001 change {\n    adds keyword "change";\n    by "bench/teach";\n    proof "Change.lean" proves ${theorems.join(" ")};\n}\n`);
    try {
      const r = known ? run(["evolve", "proposals"], d) : boxed(d, "typeshi", ["evolve", "proposals"]);
      let e; try { e = JSON.parse(r.stdout).proposals[0]; } catch { return { ok: false, why: (r.stderr || r.stdout).trim().slice(0, 400) }; }
      // Only the proof gate is asked here. The loop has its own differential, the corpus round trip, and no speed to compare.
      const proof = e.gates.find((g) => g.gate === "proof");
      if (proof?.passed) return { ok: true, why: proof.detail };
      const full = known ? spawnSync("lean", ["Change.lean"], { cwd: d, encoding: "utf8" }) : boxed(d, "lean", ["Change.lean"]);
      return { ok: false, why: `proof gate: ${proof?.detail}`, detail: (full.stdout + full.stderr).trim().slice(0, 1500) };
    } catch (e) { return { ok: false, why: e.message }; }
  });
}

/** Gate on meaning. `p` is { code, kind, lean, theorems }. Hidden programs fail without saying which. */
export function gate(p) {
  const fails = [], missing = new Set();
  let v;
  try { v = version(p.code); } catch (e) { return { ok: false, fails: [`the module does not load: ${e.message}`], derives: [] }; }
  const groups = [["corpus", CORPUS], ["broken", BROKEN], ["hidden", TASKS.map((t) => ({ name: t, src: REFS[t] }))]];
  for (const [group, programs] of groups) for (const g of programs) {
    const who = group === "hidden" ? "a hidden program" : g.name, say = (s) => { const m = `${who}: ${s}`; if (!fails.includes(m)) fails.push(m); };
    let text;
    try { text = v.contract(g.src); } catch (e) { if (group !== "broken") say(`contract failed: ${e.message}`); continue; } // a broken program the version cannot write is refused
    try {
      for (const [how, t] of [["", text], [" with blank lines and trailing spaces around it", `\n\n${text.replace(/\n/g, "  \n")}\n\n`]]) {
        const back = canonical(v.expand(t));
        if (back !== g.src) {
          const a = g.src.split("\n"), b = back.split("\n"), i = a.findIndex((l, j) => l !== b[j]);
          say(`does not round trip${how}${group === "hidden" ? "" : `: line ${i + 1} was \`${(a[i] ?? "").trim().slice(0, 100)}\`, came back \`${(b[i] ?? "").trim().slice(0, 100)}\``}`);
          break;
        }
      }
      if (group !== "broken") for (const m of derived(g.src, text)) missing.add(group === "hidden" ? "(in a hidden program)" : m);
      if (!same(compile(canonical(v.expand(text))), compile(g.src))) say("the compiler's output differs");
    } catch (e) { say(e.message); }
  }
  const derives = [...missing], construct = /construct/.test(p.kind) || derives.length > 0;
  const lean = construct ? leanGate(p.lean, p.theorems) : null;
  if (lean && !lean.ok) fails.push(`Lean: ${lean.why}${derives.length ? ` (the text leaves out ${derives.slice(0, 3).map((x) => JSON.stringify(x.slice(0, 40))).join(", ")})` : ""}${lean.detail ? `\n${lean.detail}` : ""}`);
  return { ok: fails.length === 0, fails, derives, construct, lean: lean && lean.ok };
}

/** The facts a program carries, from its base text. The same object a TypeScript answer exports as `meta`. */
export function facts(base) {
  const [top] = tree(lex(base)), un = (s) => (s === undefined ? null : s.startsWith('"') ? JSON.parse(s) : s);
  const find = (ns, ...w) => ns.find((n) => w.every((x, i) => n.head[i] === x));
  const b = top.body, g = (ns, w, i = 1) => un(find(ns, w)?.head[i]);
  const src = find(b, "source"), rights = find(b, "rights"), rd = find(b, "read"), close = find(b, "close"), lands = close && find(close.body, "lands");
  return {
    ticker: top.head[1], version: Number(g(b, "version")), from: un(find(b, "version").head[3]), rulebook: g(b, "rulebook"), counts: g(b, "counts"),
    unit: [g(b, "unit"), g(b, "unit", 2)], decimals: Number(g(b, "decimals")), grade: g(b, "grade"),
    source: { name: un(src.head[1]), page: g(src.body, "page"), terms: g(src.body, "terms") },
    rights: { status: rights.head[1], terms_page: g(rights.body, "terms_page"), clause: g(rights.body, "clause"), read_on: g(rights.body, "read_on") },
    data: { format: rd.head[1], url: un(rd.head[2]), row_limit: find(rd.body, "row_limit") ? Number(g(rd.body, "row_limit")) : null },
    lands: { days: Number(lands.head[2]), after: un(lands.head[5]) },
    settle_on: un(find(b, "settle")?.head[3]),
  };
}
const FACTS = Object.fromEntries(TASKS.map((t) => [t, facts(REFS[t])]));
const firstDiff = (a, b, at = "") => {
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return a === b ? null : `${at} is ${JSON.stringify(a)}, not ${JSON.stringify(b)}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = firstDiff(a[k] ?? null, b[k] ?? null, at ? `${at}.${k}` : k); if (d) return d; }
  return null;
};
/** Readings against the expected ones, at the task's decimals. `scale` is 10^decimals when the answer gives real numbers. */
const readingsDiff = (task, got, scale) => {
  const want = EXPECTED[task].readings;
  if (!Array.isArray(got) || got.length !== want.length) return `${got?.length} periods, not ${want.length}`;
  const i = want.findIndex(([p, n], j) => got[j][0] !== p || !(Math.abs(got[j][1] * scale - n) < 1e-6));
  return i < 0 ? null : `reading ${JSON.stringify(got[i])}, expected ${JSON.stringify([want[i][0], want[i][1] / scale])}`;
};
const dataFile = (t) => join(HERE, "tasks/data", EXPECTED[t].data);

/** `### NAME` followed by one fenced block, for each program in an answer. */
export const blocks = (raw) => Object.fromEntries([...raw.replace(/\r/g, "").matchAll(/^#+ *`?([\w-]+)`?[^\n]*\n+```[^\n]*\n([\s\S]*?)\n```/gm)].map((m) => [m[1], m[2]]));

function gradeLang(v, task, text) {
  const base = canonical(v.expand(text)), c = compile(base);
  if (!c.ok) return { why: `refused: ${c.codes.join(", ").slice(0, 200)}` };
  // TypeScript's interface has no field for the adjustment, so only the language is held to it.
  const adjusted = (src) => tree(lex(src))[0].body.some((n) => n.head[0] === "seasonally_adjusted");
  const why = firstDiff(facts(base), FACTS[task]) ?? (adjusted(base) !== adjusted(REFS[task]) ? "the seasonal adjustment is wrong" : null) ?? readingsDiff(task, count(base, dataFile(task), EXPECTED[task].today), 1);
  return { why, identical: same(c.out, compile(REFS[task]).out) };
}
function gradeTs(task, text, common) {
  return tmp((d) => {
    writeFileSync(join(d, "package.json"), '{"type":"module"}');
    writeFileSync(join(d, "common.ts"), common ?? "export {};");
    writeFileSync(join(d, "task.ts"), text);
    writeFileSync(join(d, "data"), readFileSync(dataFile(task)));
    writeFileSync(join(d, "run.mjs"), `import { readFileSync } from "node:fs";\nconst m = await import("./task.ts");\nconst r = m.count(readFileSync(new URL("./data", import.meta.url), "utf8"), ${JSON.stringify(EXPECTED[task].today)});\nconsole.log("\\n@@" + JSON.stringify({ meta: m.meta, r }));\n`);
    const r = spawnSync(process.execPath, ["--permission", `--allow-fs-read=${d}`, "--experimental-strip-types", "--no-warnings", join(d, "run.mjs")], { encoding: "utf8", timeout: 15000, env: {} });
    const line = r.stdout.split("\n").find((l) => l.startsWith("@@"));
    if (!line) return { why: `does not run: ${(r.stderr.match(/^\w*Error.*$/m)?.[0] ?? "no result").slice(0, 200)}` };
    const o = JSON.parse(line.slice(2));
    return { why: firstDiff(o.meta ?? null, FACTS[task]) ?? readingsDiff(task, o.r, 10 ** FACTS[task].decimals) };
  });
}
/** Grade one learner's raw answer. `code` is the version's module, or null for TypeScript. */
export function gradeAnswer(raw, code) {
  const b = blocks(raw), v = code === null ? null : version(code), rows = {};
  for (const t of TASKS) {
    if (b[t] === undefined) { rows[t] = { solved: false, tokens: 0, why: "no answer" }; continue; }
    let g; try { g = v ? gradeLang(v, t, b[t]) : gradeTs(t, b[t], b.common); } catch (e) { g = { why: e.message.slice(0, 200) }; }
    rows[t] = { solved: !g.why, tokens: tokens(b[t].trim()), ...(g.why ? { why: g.why } : {}), ...(g.identical !== undefined ? { identical: g.identical } : {}) };
  }
  return { rows, common: v || b.common === undefined ? 0 : tokens(b.common.trim()) };
}
/** Tasks solved first try, and program tokens (failed answers included) per solved program. */
export function score(answers, primer) {
  const all = answers.flatMap((a) => Object.values(a.rows)), solved = all.filter((r) => r.solved).length;
  const written = all.reduce((n, r) => n + r.tokens, 0) + answers.reduce((n, a) => n + a.common, 0), taught = tokens(primer);
  const per = (n) => (solved ? +(n / solved).toFixed(1) : null);
  return { solved, of: all.length, programTokens: written, tokensPerSolved: per(written), primerTokens: taught, tokensPerSolvedWithPrimer: per(written + taught * answers.length) };
}
/** The acceptance rule, on token totals: the rounded tokensPerSolved is only for reading. */
export const accepts = (child, parent, margin) =>
  child.solved > 0 && child.solved >= parent.solved && child.programTokens * parent.solved * 1000 <= parent.programTokens * child.solved * Math.round((1 - margin) * 1000);
/** The verdict on a version that passed the gate. A primer over the cap is rejected without asking a learner. */
export function judge({ primerTokens, answers, score: s, parent }, P) {
  if (primerTokens !== null && primerTokens > P.primerTokenCap) return { verdict: "rejected", reason: `the primer is ${primerTokens} tokens, over the ${P.primerTokenCap} allowed` };
  if (primerTokens === null || answers < P.learners) return { verdict: "pending", reason: "not taught yet" };
  return { verdict: accepts(s, parent, P.margin) ? "accepted" : "rejected", reason: `${s.solved} of ${s.of} solved against ${parent.solved} of ${parent.of}, ${s.tokensPerSolved} tokens per solved program against ${parent.tokensPerSolved}` };
}

/** The files that differ from the frozen protocol, amendments.json aside. An amendment names the hash it replaced and why. */
export const drifted = () => {
  const am = JSON.parse(read("amendments.json")).files;
  return Object.entries(JSON.parse(read("protocol.json")).frozen).filter(([f, h]) => sha(read(f)) !== (am[f] ? (am[f].was === h ? am[f].now : null) : h)).map(([f]) => f);
};
export const list = (dir) => (existsSync(join(HERE, dir)) ? readdirSync(join(HERE, dir)).sort() : []);
