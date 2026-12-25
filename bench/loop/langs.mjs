#!/usr/bin/env node
// The languages agents already use, on the same fresh tasks (langs.json).
//   node bench/loop/langs.mjs run <folder>     ask every learner, save the raw answers
//   node bench/loop/langs.mjs grade <folder>   compile and run saved answers in the box, write results.json
import { appendFileSync, copyFileSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { gunzipSync, gzipSync } from "node:zlib";
import { availableParallelism } from "node:os";
import { basename, join } from "node:path";
import { ROOT, SOLVE } from "../gpu/lib.mjs";
import { FRESH, HERE, SETS, SYSTEM, asker, base, fenced, prompt, sha } from "./kit.mjs";
const { blocks } = await import(join(SOLVE, "lib.mjs"));

export const G = JSON.parse(readFileSync(join(HERE, "langs.json"), "utf8")), NAME = { python: "Python", go: "Go", rust: "Rust", ruby: "Ruby" };
/** A language as a version: its rules, then the three lessons written in it. */
export const version = (l) => { const t = readFileSync(join(HERE, `langs/${l}.md`), "utf8"), i = t.indexOf("\n### "); return { source: null, primer: t.slice(0, i).trim(), lessons: blocks(t.slice(i)) }; };
/** The very prompt of the TypeScript arm with the language's name in it. */
export const ask = (l, id) => prompt(version(l), id).replace("programs in TypeScript, as described above", `programs in ${NAME[l]}, as described above`);
const rules = () => sha(JSON.stringify([G, SYSTEM, G.languages.map((l) => FRESH.map((t) => ask(l, t.id)))]));

/** Programs run in bubblewrap: no network, no home, nothing of the repository but the grader, read-only. Jobs are { lang, source?, task, program, reps? }. */
export function runAll(jobs, side = Math.max(1, availableParallelism()), worker = "loop/langs/worker.mjs", more = {}) {
  const real = (p) => realpathSync(p), sh = (c, ...a) => execFileSync(c, a, { encoding: "utf8" }).trim(), ro = (a, b = a) => ["--ro-bind", a, b];
  const go = sh("go", "env", "GOROOT"), rust = sh("rustc", "--print", "sysroot"), py = sh("python3", "-c", "import sys;print(sys.base_prefix)"), rb = sh("ruby", "-e", "puts RbConfig::CONFIG['prefix']");
  // Where cargo keeps what it builds differs by version, so it is asked, and the libraries are copied to one place.
  const libs = join(HERE, "langs/rust/target/libs"), built = execFileSync("cargo", ["build", "--release", "--locked", "--message-format=json"], { cwd: join(HERE, "langs/rust"), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 });
  rmSync(libs, { recursive: true, force: true }); mkdirSync(libs, { recursive: true });
  for (const f of built.split("\n").filter(Boolean).flatMap((l) => JSON.parse(l).filenames ?? [])) if (/\.(rlib|rmeta)$/.test(f)) copyFileSync(f, join(libs, basename(f)));
  const c = spawn("bwrap", ["--unshare-all", "--die-with-parent", "--new-session", "--clearenv", "--setenv", "PATH", `${go}/bin:${rust}/bin:${py}/bin:${rb}/bin:/usr/bin:/bin`, "--setenv", "HOME", "/tmp", "--setenv", "GOCACHE", "/tmp/go", "--setenv", "GOFLAGS", "-mod=mod", "--setenv", "GO111MODULE", "off", "--setenv", "GOTOOLCHAIN", "local", "--setenv", "LANG", "C.UTF-8",
    ...["/usr", "/bin", "/lib", "/lib64"].flatMap((p) => ["--ro-bind-try", p, p]), "--ro-bind-try", "/etc/alternatives", "/etc/alternatives", "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp", ...[...new Set([go, rust, py, rb])].filter((p) => !p.startsWith("/usr")).flatMap((p) => ro(p)),
    ...ro(real(process.execPath), "/node"), ...ro(join(HERE, "langs/rust/target/libs"), "/rs"), ...ro(SOLVE, "/w/bench/solve"), ...ro(real(join(ROOT, "site/node_modules/gpt-tokenizer")), "/w/site/node_modules/gpt-tokenizer"), ...["tasks.mjs", "langs"].flatMap((f) => ro(join(HERE, f), `/w/bench/loop/${f}`)), ...ro(join(HERE, "../compiler"), "/w/bench/compiler"),
    "--chdir", "/tmp", "--", "/node", "--no-warnings", `/w/bench/${worker}`], { stdio: ["pipe", "pipe", "inherit"] });
  return new Promise((ok, no) => { let o = ""; c.stdout.setEncoding("utf8").on("data", (d) => (o += d)); c.on("error", no); c.on("close", (code) => (code === 0 ? ok(JSON.parse(o)) : no(new Error(`the box failed (${code})`)))); c.stdin.end(JSON.stringify({ jobs, side, ...more })); });
}
export const program = (r) => (r.finish === "length" ? undefined : blocks(fenced(r.task, r.text))[r.task]);

async function run(dir) {
  mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, "head.json"), JSON.stringify({ rules: rules(), started: new Date().toISOString() }) + "\n");
  const lessons = await runAll(G.languages.flatMap((l) => SETS.lessons.map((t) => ({ lang: l, task: t.id, program: version(l).lessons[t.id] })))); if (lessons.some((r) => !r.solved)) throw new Error(`a lesson is wrong: ${JSON.stringify(lessons)}`);
  const q = asker(G.cap_usd), file = join(dir, "answers.jsonl"); let done = 0, lost = 0;
  const cells = Array.from({ length: G.learners }, (_, i) => i + 1).flatMap((learner) => FRESH.flatMap((t) => G.models.flatMap((m) => G.languages.map((lang) => ({ model: m.name, lang, task: t.id, learner })))));
  await Promise.all(cells.map(async (c) => { const { max_tokens, ...m } = G.models.find((x) => x.name === c.model); try { const r = await q(m, SYSTEM, ask(c.lang, c.task), { ...G.sampling, max_tokens }); appendFileSync(file, JSON.stringify({ ...c, finish: r.finish, tokens_in: r.tokens_in, tokens_out: r.tokens_out, text: r.text }) + "\n"); } catch (e) { if (!lost++) console.log(`lost: ${e.message}`); } if (++done % 200 === 0) console.log(`${done} of ${cells.length}, ${q.spent().toFixed(3)} USD`); }));
  q.end(); writeFileSync(join(dir, "answers.jsonl.gz"), gzipSync(readFileSync(file))); console.log(`${cells.length - lost} answers, ${lost} lost, ${q.spent().toFixed(4)} USD`);
}
async function grade(dir) {
  if (JSON.parse(readFileSync(join(dir, "head.json"), "utf8")).rules !== rules()) throw new Error("these answers are to other rules");
  const rows = gunzipSync(readFileSync(join(dir, "answers.jsonl.gz"))).toString().trim().split("\n").map((l) => JSON.parse(l)), got = await runAll(rows.map((r) => ({ lang: r.lang, task: r.task, program: program(r) }))), out = { protocol: G.protocol, rules: rules(), models: {} };
  for (const m of G.models) for (const l of G.languages) {
    const at = rows.flatMap((r, i) => (r.model === m.name && r.lang === l ? [i] : [])), right = at.filter((i) => got[i].solved), why = {}; for (const i of at) if (!got[i].solved) { const w = rows[i].finish === "length" ? "cut off" : got[i].why.split(":")[0]; why[w] = (why[w] ?? 0) + 1; }
    (out.models[m.name] ??= {})[l] = { solved: right.length, of: at.length, tokensPerRight: Math.round(right.reduce((n, i) => n + got[i].tokens, 0) / right.length), why, perTask: Object.fromEntries(FRESH.map((t) => [t.id, right.filter((i) => rows[i].task === t.id).length])) };
    console.log(m.name.padEnd(16), l.padEnd(7), `${right.length}/${at.length}`, `${((100 * right.length) / at.length).toFixed(1)}%`, JSON.stringify(why));
  }
  writeFileSync(join(dir, "results.json"), JSON.stringify(out, null, 1) + "\n");
}
if (process.argv[1] === new URL(import.meta.url).pathname) { const [cmd, dir] = process.argv.slice(2); await (cmd === "run" ? run(dir) : grade(dir)); }
