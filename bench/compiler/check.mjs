#!/usr/bin/env node
// The compiled program must do what the interpreter does: the same answer, or a stop where it stops.
//   node bench/compiler/check.mjs cases               programs written to be hard (cases.mjs)
//   node bench/compiler/check.mjs models [from] [to]  programs models wrote in the thinking test and in bench/gpu's run, on every hidden input
// Everything runs in bubblewrap. Exits 1 on any difference.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { gunzipSync } from "node:zlib";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { SOLVE } from "../gpu/lib.mjs";
import { program } from "../loop/langs.mjs";
import { taskOf } from "../loop/kit.mjs";
import cases from "./cases.mjs";
import { parserOf } from "./compile.mjs";
import { INTERPRETER, compile } from "./tock.mjs";
const HERE = new URL("./", import.meta.url).pathname, { execute, hidden, same } = await import(join(SOLVE, "lib.mjs"));

/** Every program of the redesigned language in the saved answers that parses, once: [name, program, inputs]. */
export function models() {
  const read = (f) => gunzipSync(readFileSync(f)).toString().trim().split("\n").map((l) => JSON.parse(l)), all = new Map(), parse = parserOf(INTERPRETER, vm);
  const add = (r) => { const p = program(r); if (!p?.trim() || all.has(r.task + p)) return; try { parse(p); } catch { return; } all.set(r.task + p, [r.task, p]); };
  read(join(HERE, "../loop/runs/think/answers.jsonl.gz")).filter((r) => r.arm === "g1b").forEach(add);
  const gpu = join(HERE, "../gpu/runs/bedrock-full"); for (const f of readdirSync(gpu).filter((f) => f.endsWith(".gz")).sort()) for (const r of read(join(gpu, f)).slice(1)) { const [arm, task] = r.prompt.split("/"); if (arm === "g1b") add({ ...r, task }); }
  return [...all.values()];
}
/**
 * JSON in ASCII alone. The frozen jail of bench/solve joins its input chunk by chunk as text, so a character of several bytes that falls on the border of two
 * chunks is lost. It happened once in CI, and looked like a difference.
 */
const ascii = (x) => JSON.stringify(x).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
/** Compiles many programs into one, runs each on its inputs, and holds the results against the interpreter's. */
export function check(list) {
  const dir = mkdtempSync(join(tmpdir(), "check-")), jobs = [], out = { programs: list.length, same: 0, stops: 0, different: [] };
  try {
    // The interpreter gives up on a program after three slow inputs, so it gets two at a time.
    for (const [, p, xs] of list) for (let i = 0; i < xs.length; i += 2) jobs.push({ source: INTERPRETER, call: "run(JSON.parse(__p),JSON.parse(JSON.parse(__i)))", program: ascii(p), inputs: xs.slice(i, i + 2).map(ascii) });
    const want = []; for (let i = 0; i < jobs.length; i += 500) want.push(...execute(jobs.slice(i, i + 500)).flat());
    list.forEach(([, p, xs], i) => { writeFileSync(join(dir, `p${i}.rs`), compile(p).replace("crate::rt", "rt")); writeFileSync(join(dir, `i${i}.json`), JSON.stringify(xs)); });
    const split = readFileSync(join(HERE, "main.rs"), "utf8").match(/fn split[\s\S]*?\n}\n/)[0];
    writeFileSync(join(dir, "main.rs"), `#![allow(warnings)]\n${list.map((_, i) => `mod p${i};`).join("\n")}\nfn main() { std::thread::Builder::new().stack_size(1 << 30).spawn(go).unwrap().join().unwrap() }\n${split}fn go() { let ps: &[&rt::Program] = &[${list.map((_, i) => `&p${i}::PROGRAM`).join(", ")}]; for (i, p) in ps.iter().enumerate() { let f = std::fs::read(format!("i{i}.json")).unwrap(); let order = p.order(); for r in split(&f) { unsafe { rt::reset() } let order = match &order { Ok(o) => o, Err(u) => { println!("{i} U {u}"); continue } }; match rt::Program::run(order, rt::from_json(r), r) { Ok(v) => println!("{i} O {}", String::from_utf8(rt::to_json(v)).unwrap()), Err(None) => println!("{i} E"), Err(Some(u)) => println!("{i} U {u}") } } } }\n`);
    const rustc = (...a) => { const r = spawnSync("rustc", ["--edition=2024", "-O", "-Awarnings", ...a], { cwd: dir, encoding: "utf8" }); if (r.status) throw new Error(r.stderr.slice(0, 2000)); };
    rustc("--crate-type", "rlib", "--crate-name", "rt", join(HERE, "rt.rs"), "-o", "librt.rlib"); rustc("-Ccodegen-units=16", "--extern", "rt=librt.rlib", "main.rs", "-o", "prog");
    const r = spawnSync("bwrap", ["--unshare-all", "--die-with-parent", "--clearenv", ...["/usr", "/bin", "/lib", "/lib64"].flatMap((p) => ["--ro-bind-try", p, p]), "--ro-bind", dir, "/d", "--chdir", "/d", "./prog"], { encoding: "utf8", maxBuffer: 1 << 30, timeout: 600000 });
    if (r.status !== 0) throw new Error(`the compiled programs did not finish: ${r.status ?? r.signal} ${r.stderr.slice(0, 500)}`);
    const got = list.map(() => []); for (const l of r.stdout.trim().split("\n")) { const [i, k] = l.split(" ", 2); got[i].push([k, l.slice(i.length + 3)]); }
    let at = 0; list.forEach(([name, , xs], i) => xs.forEach((x, j) => { const w = want[at++], g = got[i][j] ?? ["missing"], ok = "ok" in w; if (ok ? g[0] === "O" && same(w.ok, JSON.parse(g[1])) : g[0] === "E") { out.same++; if (!ok) out.stops++; } else out.different.push({ name, input: x, interpreter: w, compiled: g.join(" ").slice(0, 200) }); }));
    return out;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [cmd, from = 0, to] = process.argv.slice(2), list = cmd === "cases" ? cases : models().slice(+from, to && +to).map(([t, p]) => [t, p, hidden(taskOf(t)).map((h) => h[0])]), sum = { programs: 0, same: 0, stops: 0, different: 0 };
  for (let i = 0; i < list.length; i += 150) { const r = check(list.slice(i, i + 150)); sum.programs += r.programs; sum.same += r.same; sum.stops += r.stops; sum.different += r.different.length; for (const d of r.different.slice(0, 5)) console.log(JSON.stringify(d).slice(0, 500)); }
  console.log(`${sum.programs} programs: ${sum.same} results the same, ${sum.stops} of them stops, ${sum.different} different`); process.exitCode = sum.different ? 1 : 0;
}
