// The code view and the checker must agree: every good tree renders to typeshi that `typeshi check` passes,
// and every bad tree renders to typeshi it refuses with the expected SHI code.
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

/** Does a code view agree with the checker on every good and bad tree? */
export function checkerAgrees(v = BASE.code, bin = typeshiBin()) {
  const good = CORPUS.map((t) => { const r = checkSource(renderCode(t, v), bin); return { tree: t.name, passes: r.ok, codes: r.codes, ...(r.ok ? {} : { out: r.out }) }; });
  const bad = NEGATIVES.map((n) => { const r = checkSource(renderCode(n.tree, v), bin); return { tree: n.tree.name, property: n.property, expect: n.expect, why: n.why, refused: !r.ok, codes: r.codes, matched: !r.ok && r.codes.includes(n.expect) }; });
  return { ok: good.every((g) => g.passes) && bad.every((b) => b.matched), good, bad };
}
