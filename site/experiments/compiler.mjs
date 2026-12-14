// The compiler the site ships, as a checker for bench/evolve/check.mjs: the same wasm the browser loads,
// so the experiments and the build need no Rust toolchain. bench/test checks it agrees with the native binary.
import { readFileSync } from "node:fs";

const wasm = await import(new URL("../src/wasm/typeshi_wasm.js", import.meta.url).href);
wasm.initSync({ module: readFileSync(new URL("../public/typeshi.wasm", import.meta.url)) });

/** `typeshi check` on one source: { ok, codes, out }, where codes are the distinct error codes. */
export function wasmCheck(src) {
  const r = JSON.parse(wasm.transpile(src, false));
  const errors = r.diags.filter((d) => d.severity === "error");
  const codes = [...new Set(errors.map((d) => d.code ?? "error"))];
  return { ok: r.ok && errors.length === 0, codes, out: errors.map((d) => d.rendered.split("\n")[0]).join("\n").slice(0, 600) };
}
