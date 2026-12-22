// The code view and the checker must agree: every good tree renders to typeshi that `typeshi check` passes,
// and every bad tree renders to typeshi it refuses with the expected SHI code.
//
// A checker is a function from source to { ok, codes, out }. The default runs the native binary; the site
// passes the wasm build it ships (site/experiments/compiler.mjs), which needs no Rust toolchain.
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sh, typeshiBin } from "../lib/common.mjs";
import { CORPUS, NEGATIVES, renderCode, BASE } from "./tree.mjs";

/** Run `typeshi check` on one source. Returns { ok, codes, out }. */
export function checkSource(src, bin = typeshiBin()) {
  const dir = mkdtempSync(join(tmpdir(), "typeshi-bench-"));
  try {
    const file = join(dir, "lib.shi");
    writeFileSync(file, src);
    const r = sh(bin, ["check", file, "--json"]);
    const diags = r.out.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    const codes = [...new Set(diags.filter((d) => d.severity === "error").map((d) => d.code ?? "error"))];
    return { ok: r.ok, codes, out: (r.out + r.err).trim().slice(0, 600) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** A checker from a binary path, or the checker itself when one is passed. */
export const checkerOf = (check) => (typeof check === "function" ? check : (src) => checkSource(src, check ?? typeshiBin()));

/** Does a code view agree with the checker on every good and bad tree? */
export function checkerAgrees(v = BASE.code, check) {
  const run = checkerOf(check);
  const good = CORPUS.map((t) => { const r = run(renderCode(t, v)); return { tree: t.name, passes: r.ok, codes: r.codes, ...(r.ok ? {} : { out: r.out }) }; });
  const bad = NEGATIVES.map((n) => { const r = run(renderCode(n.tree, v)); return { tree: n.tree.name, property: n.property, expect: n.expect, why: n.why, refused: !r.ok, codes: r.codes, matched: !r.ok && r.codes.includes(n.expect) }; });
  return { ok: good.every((g) => g.passes) && bad.every((b) => b.matched), good, bad };
}
