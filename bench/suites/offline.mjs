// Suites that need no model and no network. Every number here is measured by running the real
// compiler on files in this repo.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, basename } from "node:path";
import { ROOT, sh, typeshiBin, walk, median, lexTokens } from "../lib/common.mjs";

const bin = () => typeshiBin();
const read = (p) => readFileSync(p, "utf8");

/** Real exploits refused: every docs/exploits case must be refused with the check its header names. */
export function exploits() {
  const dir = join(ROOT, "docs/exploits");
  const cases = readdirSync(dir).filter((f) => f.endsWith(".shi")).sort().map((f) => {
    const src = read(join(dir, f));
    const hdr = Object.fromEntries(src.split("\n").filter((l) => l.startsWith("// ")).map((l) => l.slice(3).split(": ")).filter((p) => p.length >= 2).map(([k, ...v]) => [k, v.join(": ")]));
    const r = sh(bin(), ["check", join("docs/exploits", f), "--json"]);
    const codes = r.out.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((d) => d?.severity === "error").map((d) => d.code);
    return { file: f, exploit: hdr.exploit, lost: hdr.lost, expected: hdr.check, refused: !r.ok, codes, matched: codes.includes(hdr.check) };
  });
  const clean = sh(bin(), ["check", "examples/trenches"]);
  return {
    mode: "real",
    summary: { refused: cases.filter((c) => c.refused).length, matched: cases.filter((c) => c.matched).length, total: cases.length, falsePositiveControl: clean.ok ? "examples/trenches passes" : "examples/trenches REFUSED" },
    cases,
    // Losses are shown: no other language was run on these cases, so there is no number to compare.
    comparators: ["rust", "typescript", "solidity", "lean", "dafny", "verus"].map((l) => ({ lang: l, status: "not run", reason: "the cases exist only in typeshi; no port to compare against yet" })),
  };
}

/** Check time and source size. Hand-written Rust is not in the repo, so the stand-in is the Rust typeshi emits. */
export function speed({ runs = 15 } = {}) {
  const targets = ["examples/trenches", "docs/exploits", "tests/fixtures"];
  const check = targets.map((t) => {
    const ms = Array.from({ length: runs }, () => sh(bin(), ["check", t]).ms);
    return { target: t, runs, medianMs: +median(ms).toFixed(1), minMs: +Math.min(...ms).toFixed(1), maxMs: +Math.max(...ms).toFixed(1) };
  });
  const sizes = walk(join(ROOT, "examples"), "lib.shi").map((shi) => {
    const rs = shi.replace(/lib\.shi$/, "lib.rs");
    const a = read(shi), b = read(rs);
    return { example: shi.replace(ROOT + "/", ""), shiTokens: lexTokens(a), rustTokens: lexTokens(b), shiBytes: a.length, rustBytes: b.length, tokenRatio: +(lexTokens(a) / lexTokens(b)).toFixed(3) };
  }).filter((s) => !Number.isNaN(s.tokenRatio));
  return {
    mode: "real",
    check,
    sourceSize: { note: "typeshi source against the Rust it emits (a stand-in for hand-written Rust, which is not in the repo). Lexical tokens, not model tokens.", rows: sizes },
    unmeasured: [
      { metric: "runtime against hand-written Rust", status: "not measured", reason: "typeshi emits plain Rust, so runtime equals the emitted Rust by construction; no hand-written twin exists to time" },
      { metric: "cargo check of emitted Rust", status: "not measured", reason: "needs the Anchor crates; CI job `anchor (1.2)` does this, this script does not time it" },
    ],
  };
}

/** Targets from one source: how many different outputs one .shi file produces, each checked non-empty. */
export function targets() {
  const rows = [];
  for (const f of readdirSync(join(ROOT, "rules")).filter((x) => x.endsWith(".shi"))) {
    const outs = {};
    for (const t of ["text", "json", "hash", "bindings", "code-hash", "ts", "anchor", "manifest"]) {
      const r = sh(bin(), ["rule", join("rules", f), "--emit", t]);
      outs[t] = r.ok && r.out.trim().length > 0 ? lexTokens(r.out) : null;
    }
    rows.push({ source: `rules/${f}`, outputs: outs, produced: Object.values(outs).filter((v) => v !== null).length, total: Object.keys(outs).length });
  }
  const shi = join(ROOT, "examples/trenches/programs/vault/src/lib.shi");
  const exp = sh(bin(), ["expand", shi.replace(ROOT + "/", "")]);
  return { mode: "real", rules: rows, solanaProgram: { source: "examples/trenches/programs/vault/src/lib.shi", rustExpanded: exp.ok && exp.out.length > 0 } };
}

/** Which comparison tools exist on the machine that ran the bench. Absent tools are shown, not hidden. */
export function tools() {
  // [lang, command or null, args, binary status, source]. Binary names were checked against each project's own
  // docs on 2026-12-09. "candidate" means a likely project but a weak fit; null command means nothing to probe.
  const probes = [
    ["typeshi", typeshiBin(), ["--help"], "confirmed", "this repo"],
    ["rust", "rustc", ["--version"], "confirmed", "rust-lang.org"],
    ["typescript", "tsc", ["--version"], "confirmed", "typescriptlang.org"],
    ["solidity", "solc", ["--version"], "confirmed", "soliditylang.org"],
    ["lean", "lean", ["--version"], "confirmed", "lean-lang.org"],
    ["dafny", "dafny", ["--version"], "confirmed", "dafny.org"],
    ["verus", "verus", ["--version"], "confirmed", "github.com/verus-lang/verus"],
    ["moonbit", "moon", ["version"], "confirmed", "moonbitlang.com/download"],
    ["zero", "zero", ["--version"], "confirmed", "github.com/vercel-labs/zerolang"],
    ["mage", "mage-parse", [], "candidate", "github.com/nervosys/MachineGenetics (prototype parser; weak fit)"],
    ["djinnlang", null, [], "no public tool", "arXiv 2609.23954 links no code"],
    ["zi", null, [], "unconfirmed", "no language by this name found"],
  ];
  return {
    mode: "real",
    tools: probes.map(([lang, cmd, args, binary, source]) => {
      if (!cmd) return { lang, present: false, version: null, binary, source };
      const r = sh(cmd, args, { timeout: 10000 });
      // A binary that exists but cannot report its version (a broken toolchain shim) is not a usable tool.
      const present = !r.missing && r.ok;
      return { lang, present, version: present ? (r.out || r.err).split("\n")[0].slice(0, 80) : null, ...(r.missing || r.ok ? {} : { note: (r.out || r.err).split("\n")[0].slice(0, 80) }), binary, source };
    }),
  };
}
