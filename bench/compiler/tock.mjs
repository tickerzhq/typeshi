#!/usr/bin/env node
// Compiles a tock program to a native one, and runs it. Needs rustc.
//   node bench/compiler/tock.mjs build <program> <out>       the program, compiled
//   node bench/compiler/tock.mjs run <program> <input.json>  compile, run once, print the answer
//   node bench/compiler/tock.mjs quick <program> <out>       built several times sooner, and somewhat slower to run: for trying things. `run` uses it.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import vm from "node:vm";
import { parserOf, rust } from "./compile.mjs";
const HERE = new URL("./", import.meta.url).pathname, raw = readFileSync(join(HERE, "../solve/runs/g1b/proposal.raw.md"), "utf8");
/** The interpreter whose language this compiles, as the model that wrote it left it. */
export const INTERPRETER = `${raw.match(/^```(?:js|javascript)\n([\s\S]*?)\n```/m)[1]}\n`;
export const compile = (program) => rust(parserOf(INTERPRETER, vm)(program));
export function build(program, out) {
  const dir = mkdtempSync(join(tmpdir(), "tock-"));
  try { writeFileSync(join(dir, "prog.rs"), compile(program)); for (const f of ["rt.rs", "main.rs"]) copyFileSync(join(HERE, f), join(dir, f)); execFileSync("rustc", ["--edition=2024", "-O", "-Awarnings", "-o", resolve(out), "main.rs"], { cwd: dir, stdio: ["ignore", "ignore", "inherit"] }); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const rustc = (cwd, ...a) => execFileSync("rustc", ["--edition=2024", "-O", "-Awarnings", ...a], { cwd, stdio: ["ignore", "ignore", "inherit"] });
/** The runtime and the part that reads inputs, as one library. Built once for each version of them and of rustc, then kept. */
function runtime() {
  const main = readFileSync(join(HERE, "main.rs"), "utf8"), rt = readFileSync(join(HERE, "rt.rs"), "utf8"), go = main.slice(main.indexOf("fn split")).replace("fn go() {", "fn go(p: &'static Program) {").replace("prog::PROGRAM", "p").replaceAll("rt::", "");
  const source = `${rt}\npub fn start(p: &'static Program) { std::thread::Builder::new().stack_size(1 << 30).spawn(move || go(p)).unwrap().join().unwrap() }\n${go}`;
  const at = join(process.env.XDG_CACHE_HOME ?? join(homedir(), ".cache"), "tock", createHash("sha256").update(source).update(execFileSync("rustc", ["-vV"])).digest("hex").slice(0, 32)), lib = join(at, "librt.rlib");
  if (!existsSync(lib)) {
    mkdirSync(at, { recursive: true }); const dir = mkdtempSync(join(at, "new-"));
    // Moved into place whole, so two builds at once never see half a library.
    try { writeFileSync(join(dir, "rt.rs"), source); rustc(dir, "--crate-type", "rlib", "--crate-name", "rt", "rt.rs", "-o", "librt.rlib"); renameSync(join(dir, "librt.rlib"), lib); } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  return lib;
}
export function quick(program, out) {
  const lib = runtime(), dir = mkdtempSync(join(tmpdir(), "tock-"));
  try { writeFileSync(join(dir, "prog.rs"), compile(program)); writeFileSync(join(dir, "main.rs"), `#![allow(warnings)]\nextern crate rt;\n#[path = "prog.rs"] mod prog;\nfn main() { rt::start(&prog::PROGRAM) }\n`); rustc(dir, "--extern", `rt=${lib}`, "-o", resolve(out), "main.rs"); } finally { rmSync(dir, { recursive: true, force: true }); }
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [cmd, program, x] = process.argv.slice(2);
  if (cmd === "build") build(readFileSync(program, "utf8"), x);
  else if (cmd === "quick") quick(readFileSync(program, "utf8"), x);
  else if (cmd === "run") {
    const dir = mkdtempSync(join(tmpdir(), "tock-"));
    try { quick(readFileSync(program, "utf8"), join(dir, "prog")); writeFileSync(join(dir, "in.json"), JSON.stringify([JSON.parse(readFileSync(x, "utf8"))])); execFileSync("./prog", ["in.json", "0"], { cwd: dir }); const o = JSON.parse(readFileSync(join(dir, "out.json"), "utf8")); if (o.unsupported) throw new Error(`not compiled: ${o.unsupported}`); if ("ok" in o.rows[0]) console.log(JSON.stringify(o.rows[0].ok)); else { console.error("the program stopped"); process.exitCode = 1; } } finally { rmSync(dir, { recursive: true, force: true }); }
  } else throw new Error("build, quick or run");
}
