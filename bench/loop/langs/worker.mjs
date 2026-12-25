// Runs inside the box: compiles and runs programs in real languages on bench/solve's hidden inputs. Jobs on stdin, results on stdout.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { stripTypeScriptTypes } from "node:module";
const { SETS, hidden, same, tokens } = await import("/w/bench/solve/lib.mjs"), FRESH = (await import("/w/bench/loop/tasks.mjs")).default, all = [...Object.values(SETS).flat(), ...FRESH];
const { jobs, side } = JSON.parse(readFileSync(0, "utf8")), H = "/w/bench/loop/langs", serde = readdirSync("/rs").find((f) => /^libserde_json-.*\.rlib$/.test(f));
const RUN = { python: ["/usr/bin/env", "python3", "-B", "main.py"], ruby: ["/usr/bin/env", "ruby", "main.rb"], go: ["./prog"], rust: ["./prog"], ts: ["/node", "--no-warnings", "main.js"], tock: ["/node", "--no-warnings", "--stack-size=4000", "main.js"] };
const FILES = { python: ["main.py", "prog.py"], ruby: ["main.rb", "prog.rb"], go: ["main.go.txt", "prog.go", "main.go"], rust: ["main.rs", "prog.rs"], ts: ["main.js", "prog.js"], tock: ["main.js", "prog.js"] };
const COMPILE = { go: ["go", "build", "-o", "prog", "main.go", "prog.go"], rust: ["rustc", "--edition=2021", "-O", "-Awarnings", "-L", "/rs", "--extern", `serde_json=/rs/${serde}`, "-o", "prog", "main.rs"] };
const sh = (cmd, cwd, ms) => new Promise((ok) => {
  // 6 GB of address space is far more than any right program needs, and stops one that grows without end. Node and Go reserve more than they use.
  const c = spawn("prlimit", [...(/node|prog|^go$/.test(cmd[0]) ? [] : ["--as=6000000000"]), "--cpu=" + Math.ceil(ms / 1000 * 4), "--", ...cmd], { cwd, stdio: ["ignore", "ignore", "pipe"] }); let e = "", late = false;
  const t = setTimeout(() => { late = true; c.kill("SIGKILL"); }, ms); c.stderr.on("data", (d) => { if (e.length < 4000) e += d; });
  c.on("close", (code) => { clearTimeout(t); ok({ code: late ? "late" : code, e }); });
});
let n = 0;
async function one({ lang, source, task, program, reps = 0 }) {
  if (program === undefined || !program.trim()) return { solved: false, why: "no answer", tokens: 0 };
  const dir = `/tmp/j${n++}`, t = all.find((x) => x.id === task), h = hidden(t), [main, prog, as] = FILES[lang], size = tokens(program.trim()), no = (why) => ({ solved: false, why, tokens: size }); mkdirSync(dir);
  try {
    if (lang === "ts") try { program = stripTypeScriptTypes(program.replace(/^export (default )?/gm, "")); } catch { return no("does not compile"); }
    cpSync(`${H}/${main}`, `${dir}/${as ?? main}`); writeFileSync(`${dir}/${prog}`, program); if (source) writeFileSync(`${dir}/lang.js`, source); writeFileSync(`${dir}/in.json`, JSON.stringify(h.map((x) => x[0])));
    if (COMPILE[lang]) { const c = await sh(COMPILE[lang], dir, 120000); if (c.code !== 0) return no(`does not compile: ${c.e.split("\n").find((l) => /error|prog\.go:/.test(l))?.slice(0, 160) ?? c.code}`); }
    const r = await sh([...RUN[lang], "in.json", String(reps)], dir, 20000 + reps * 500);
    if (!existsSync(`${dir}/out.json`)) return no(r.code === "late" ? "ran out of time" : `stopped: ${r.e.trim().split("\n").at(-1)?.slice(0, 160)}`);
    const o = JSON.parse(readFileSync(`${dir}/out.json`, "utf8")), bad = o.rows.findIndex((x, i) => !("ok" in x && same(x.ok, h[i][1])));
    return bad < 0 ? { solved: true, tokens: size, ...(reps ? { us: o.ns / 1000 / reps / h.length } : {}) } : no("err" in o.rows[bad] ? `stopped: ${o.rows[bad].err}` : "a wrong value");
  } catch (e) { return no(`stopped the grader: ${String(e.message).slice(0, 100)}`); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const out = []; let at = 0;
if (jobs.some((j) => j.lang === "go")) { mkdirSync("/tmp/warm"); cpSync(`${H}/main.go.txt`, "/tmp/warm/main.go"); writeFileSync("/tmp/warm/prog.go", "package main\nimport (_ \"sort\"; _ \"strings\"; _ \"regexp\"; _ \"math\"; _ \"container/heap\"; _ \"bytes\"; _ \"unicode\")\nfunc solve(x any) any { return x }\n"); const w = await sh(COMPILE.go, "/tmp/warm", 180000); if (w.code !== 0) throw new Error(`go does not build here: ${w.e.slice(0, 300)}`); }
await Promise.all(Array.from({ length: side }, async () => { while (at < jobs.length) { const i = at++; out[i] = await one(jobs[i]); } }));
process.stdout.write(JSON.stringify(out));
