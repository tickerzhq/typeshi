#!/usr/bin/env node
// Compiles a tock program to a native one, and runs it. Needs rustc.
//   node bench/compiler/tock.mjs build <program> <out>       the program, compiled
//   node bench/compiler/tock.mjs run <program> <input.json>  compile, run once, print the answer
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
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
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [cmd, program, x] = process.argv.slice(2);
  if (cmd === "build") build(readFileSync(program, "utf8"), x);
  else if (cmd === "run") {
    const dir = mkdtempSync(join(tmpdir(), "tock-"));
    try { build(readFileSync(program, "utf8"), join(dir, "prog")); writeFileSync(join(dir, "in.json"), JSON.stringify([JSON.parse(readFileSync(x, "utf8"))])); execFileSync("./prog", ["in.json", "0"], { cwd: dir }); const o = JSON.parse(readFileSync(join(dir, "out.json"), "utf8")); if (o.unsupported) throw new Error(`not compiled: ${o.unsupported}`); if ("ok" in o.rows[0]) console.log(JSON.stringify(o.rows[0].ok)); else { console.error("the program stopped"); process.exitCode = 1; } } finally { rmSync(dir, { recursive: true, force: true }); }
  } else throw new Error("build or run");
}
