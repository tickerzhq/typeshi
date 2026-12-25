// Inside the box: builds every program first, then runs them in turns, round after round, one at a time. Keeps each one's best round.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { stripTypeScriptTypes } from "node:module";
const { SETS, hidden, same } = await import("/w/bench/solve/lib.mjs"), FRESH = (await import("/w/bench/loop/tasks.mjs")).default, all = [...Object.values(SETS).flat(), ...FRESH];
const { jobs, rounds, reps } = JSON.parse(readFileSync(0, "utf8")), H = "/w/bench/loop/langs", K = "/w/bench/compiler", serde = readdirSync("/rs").find((f) => /^libserde_json-.*\.rlib$/.test(f));
const L = {
  python: { files: [[`${H}/main.py`, "main.py"]], prog: "prog.py", run: ["python3", "-B", "main.py"] }, ruby: { files: [[`${H}/main.rb`, "main.rb"]], prog: "prog.rb", run: ["ruby", "main.rb"] },
  go: { files: [[`${H}/main.go.txt`, "main.go"]], prog: "prog.go", build: ["go", "build", "-o", "prog", "main.go", "prog.go"], run: ["./prog"] },
  rust: { files: [[`${H}/main.rs`, "main.rs"]], prog: "prog.rs", build: ["rustc", "--edition=2021", "-O", "-Awarnings", "-L", "/rs", "--extern", `serde_json=/rs/${serde}`, "-o", "prog", "main.rs"], run: ["./prog"] },
  ts: { files: [[`${H}/main.js`, "main.js"]], prog: "prog.js", run: ["/node", "--no-warnings", "main.js"] }, interpreted: { files: [[`${H}/main.js`, "main.js"]], prog: "prog.js", run: ["/node", "--no-warnings", "--stack-size=4000", "main.js"] },
  tock: { files: [[`${K}/main.rs`, "main.rs"], [`${K}/rt.rs`, "rt.rs"]], prog: "prog.rs", build: ["rustc", "--edition=2024", "-O", "-Awarnings", "-o", "prog", "main.rs"], run: ["./prog"] },
};
const inputs = (j) => hidden(all.find((t) => t.id === j.task)), out = jobs.map(() => ({ us: null }));
const sh = (c, cwd) => new Promise((ok) => { const p = spawn(c[0], c.slice(1), { cwd, stdio: ["ignore", "ignore", "pipe"] }); let e = ""; p.stderr.on("data", (d) => (e += d)); p.on("close", (code) => ok(code ? e || "failed" : "")); });
let at = 0;
await Promise.all([0, 1, 2, 3].map(async () => { while (at < jobs.length) { const i = at++, j = jobs[i], l = L[j.lang], d = `/tmp/j${i}`; mkdirSync(d); for (const [a, b] of l.files) cpSync(a, `${d}/${b}`); writeFileSync(`${d}/${l.prog}`, j.lang === "ts" ? stripTypeScriptTypes(j.program.replace(/^export (default )?/gm, "")) : j.program); if (j.source) writeFileSync(`${d}/lang.js`, j.source); writeFileSync(`${d}/in.json`, JSON.stringify(inputs(j).map((x) => x[0]))); if (l.build) { const t = Date.now(), e = await sh(l.build, d); out[i].build = Date.now() - t; if (e) out[i].bad = e.slice(0, 300); } } }));
for (let r = 0; r < rounds; r++) for (const [i, j] of jobs.entries()) {
  if (out[i].bad) continue; const d = `/tmp/j${i}`; spawnSync(L[j.lang].run[0], [...L[j.lang].run.slice(1), "in.json", String(j.lang === "interpreted" ? 5 : reps)], { cwd: d, timeout: 60000 });
  if (!existsSync(`${d}/out.json`)) { out[i].bad = "no answer"; continue; } const o = JSON.parse(readFileSync(`${d}/out.json`, "utf8")), h = inputs(j);
  if (!o.rows || !o.rows.every((x, k) => "ok" in x && same(x.ok, h[k][1]))) { out[i].bad = "a wrong answer"; continue; }
  const us = o.ns / 1000 / (j.lang === "interpreted" ? 5 : reps) / h.length; out[i].us = Math.min(out[i].us ?? Infinity, us);
}
process.stdout.write(JSON.stringify(out));
