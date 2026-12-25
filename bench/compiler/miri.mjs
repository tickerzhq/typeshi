#!/usr/bin/env node
// Runs compiled programs in Miri, Rust's checker of memory use: every pointer, every access. rt.rs manages its memory by hand, so a right answer is not enough.
//   node bench/compiler/miri.mjs    the hard cases but the longest, and one right program of a model for each task. Needs the nightly toolchain with miri and rust-src.
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SOLVE } from "../gpu/lib.mjs";
import { taskOf } from "../loop/kit.mjs";
import cases from "./cases.mjs";
import { compile } from "./tock.mjs";
const HERE = new URL("./", import.meta.url).pathname, { hidden } = await import(join(SOLVE, "lib.mjs")), text = (s) => `r#####"${s}"#####`;
const right = JSON.parse(readFileSync(join(HERE, "runs/right.json"), "utf8")).filter((x, i, a) => x.lang === "g1b" && a.findIndex((y) => y.lang === "g1b" && y.task === x.task) === i);
const list = [...cases.filter(([n]) => !/too long|too deep/.test(n)).map(([n, p, xs]) => [n, p, xs.length > 100 ? xs.filter((_, i) => i % 17 === 0) : xs]), ...right.map((x) => [x.task, x.program, hidden(taskOf(x.task)).slice(0, 4).map((h) => h[0])])];
const dir = mkdtempSync(join(tmpdir(), "miri-"));
try {
  mkdirSync(join(dir, "src")); writeFileSync(join(dir, "Cargo.toml"), '[package]\nname = "m"\nversion = "0.0.0"\nedition = "2024"\n\n[workspace]\n'); copyFileSync(join(HERE, "rt.rs"), join(dir, "src/rt.rs"));
  list.forEach(([, p], i) => writeFileSync(join(dir, `src/p${i}.rs`), compile(p)));
  writeFileSync(join(dir, "src/main.rs"), `#![allow(warnings)]\nmod rt;\n${list.map((_, i) => `mod p${i};`).join("\n")}\nfn main() {\n${list.map(([, , xs], i) => `one(&p${i}::PROGRAM, &[${xs.map((x) => text(JSON.stringify(x))).join(", ")}]);`).join("\n")}\n}\nfn one(p: &rt::Program, xs: &[&str]) { let Ok(o) = p.order() else { return }; for x in xs { unsafe { rt::reset() } if let Ok(v) = rt::Program::run(&o, rt::from_json(x.as_bytes()), x.as_bytes()) { std::hint::black_box(rt::to_json(v)); } } }\n`);
  const r = spawnSync("cargo", ["+nightly", "miri", "run", "-q"], { cwd: dir, encoding: "utf8", env: { ...process.env, MIRIFLAGS: "-Zmiri-disable-isolation -Zmiri-ignore-leaks" }, maxBuffer: 1 << 28 });
  if (r.status !== 0) console.log(r.stderr.slice(0, 3000)); console.log(`${list.length} programs in Miri: ${r.status === 0 ? "no fault" : "a fault"}`); process.exitCode = r.status === 0 ? 0 : 1;
} finally { rmSync(dir, { recursive: true, force: true }); }
