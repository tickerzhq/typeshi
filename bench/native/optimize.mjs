#!/usr/bin/env node
// Offline minimization over the eight binary choices in the native benchmark.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { initSync, plain, transpile } from "../../site/src/wasm/typeshi_wasm.js";
import { lexTokens } from "../lib/common.mjs";
import { CODE_CHOICES, CORPUS, NEGATIVES, codeView, parseCode, renderCode, same } from "./tree.mjs";

initSync({ module: readFileSync(new URL("../../site/public/typeshi.wasm", import.meta.url)) });
const compile = source => JSON.parse(transpile(source, false)); // Keep logging observable.
const axes = Object.entries(CODE_CHOICES).flatMap(([group, choices]) =>
  Object.entries(choices).map(([key, options]) => ({ group, key, options })));
const views = Array.from({ length: 2 ** axes.length }, (_, mask) => {
  const view = codeView("n" + mask);
  for (const [bit, { group, key, options }] of axes.entries()) {
    view[group][key] = options[(mask >> bit) & 1];
  }
  return view;
});

function evaluate(tree, view) {
  const source = renderCode(tree, view);
  let roundTrip = false;
  try { roundTrip = same(parseCode(source, view), tree); } catch { /* A failed parse disqualifies this view. */ }
  return { source, roundTrip, output: compile(source) };
}

export function study() {
  const tasks = [...CORPUS.map(tree => ({ tree })), ...NEGATIVES];
  const reference = new Map();
  const rows = views.map(view => {
    let roundTrip = true, decisions = true, identical = true, sourceBytes = 0, lexicalTokens = 0;
    for (const { tree, expect } of tasks) {
      const result = evaluate(tree, view);
      const { source, output } = result;
      roundTrip &&= result.roundTrip;
      if (expect) {
        decisions &&= !output.ok && output.diags.some(d => d.code === expect && d.severity === "error");
      } else {
        decisions &&= output.ok && output.rust.length > 0;
        if (view === views[0]) reference.set(tree.name, output.rust);
        identical &&= output.ok && output.rust === reference.get(tree.name);
        sourceBytes += Buffer.byteLength(source);
        lexicalTokens += lexTokens(source);
      }
    }
    return { view, roundTrip, decisions, identical, sourceBytes, lexicalTokens };
  });
  const baseline = rows[0];
  const eligible = rows.filter(r => r.roundTrip && r.decisions && r.identical);
  if (!eligible.includes(baseline)) throw Error("The shipped compiler or baseline disagrees with the fixtures.");
  const shortest = eligible.reduce((best, row) => row.sourceBytes < best.sourceBytes ? row : best);
  const measure = ({ view, sourceBytes, lexicalTokens }) => ({ ...view, sourceBytes, lexicalTokens });
  return {
    programs: CORPUS.map(t => t.name), acceptedPrograms: CORPUS.length, rejectedPrograms: NEGATIVES.length,
    variants: rows.length, compilations: rows.length * tasks.length,
    allRoundTrips: rows.filter(r => r.roundTrip).length,
    allExpectedDecisions: rows.filter(r => r.decisions).length,
    identicalRust: rows.filter(r => r.identical).length, eligible: eligible.length,
    shorterEligible: eligible.filter(r => r.sourceBytes < baseline.sourceBytes).length,
    baseline: measure(baseline), shortest: measure(shortest),
    savedBytes: baseline.sourceBytes - shortest.sourceBytes,
    savedPercent: +(100 * (1 - shortest.sourceBytes / baseline.sourceBytes)).toFixed(2),
  };
}

// The benchmark parser discards details such as comments, the program ID and
// some attributes. Require an exact source reconstruction before optimizing.
export function optimizeSource(source) {
  let tree;
  for (const view of views) {
    try {
      const parsed = parseCode(source, view);
      if (renderCode(parsed, view) === source) {
        tree = parsed;
        break;
      }
    } catch { /* Try the next supported view. */ }
  }
  if (!tree) throw Error("Unsupported source. Only exact benchmark layouts, IDs and generated comments are accepted.");
  const original = compile(source);
  if (!original.ok || !original.rust) throw Error("The input did not compile.");
  let best = source;
  for (const view of views) {
    const candidate = evaluate(tree, view);
    if (candidate.roundTrip && candidate.output.ok && candidate.output.rust === original.rust &&
        Buffer.byteLength(candidate.source) < Buffer.byteLength(best)) best = candidate.source;
  }
  return best;
}

// The same 13 fixtures in the slang and in the plain dialect, through the compiler's own rewrite.
// A dialect counts only if every accepted program emits identical Rust and every rejected one
// fails with the same check.
export function dialects() {
  const view = views[0];
  const rows = [...CORPUS.map(tree => ({ tree })), ...NEGATIVES].map(({ tree, expect }) => {
    const slang = renderCode(tree, view);
    const rewrite = JSON.parse(plain(slang));
    if (!rewrite.ok) throw Error(tree.name + ": " + rewrite.error);
    const [a, b] = [compile(slang), compile(rewrite.plain)];
    const codes = o => o.diags.filter(d => d.severity === "error").map(d => d.code).sort().join(",");
    const agree = expect ? !a.ok && !b.ok && codes(a) === codes(b) && codes(a).includes(expect)
      : a.ok && b.ok && a.rust === b.rust;
    return { name: tree.name, expect: expect ?? null, agree, slang, plain: rewrite.plain };
  });
  const sum = (key, f) => rows.filter(r => !r.expect).reduce((n, r) => n + f(r[key]), 0);
  const bytes = s => Buffer.byteLength(s);
  return {
    fixtures: rows.length, agree: rows.filter(r => r.agree).length,
    slang: { sourceBytes: sum("slang", bytes), lexicalTokens: sum("slang", lexTokens) },
    plain: { sourceBytes: sum("plain", bytes), lexicalTokens: sum("plain", lexTokens) },
  };
}

function main(args) {
  if (!args.length) return JSON.stringify({ ...study(), dialects: dialects() }, null, 2) + "\n";
  const usage = "Usage: node bench/native/optimize.mjs [--emit <program> | --file <input.shi>]\nPrograms: " +
    CORPUS.map(t => t.name).join(", ") + "\n--file requires the exact native benchmark syntax and layout.\n";
  if (args.length === 1 && args[0] === "--help") return usage;
  const [option, name] = args;
  if (args.length === 2 && option === "--emit") {
    const tree = CORPUS.find(t => t.name === name);
    if (!tree) throw Error("Unknown program. " + usage);
    return renderCode(tree, study().shortest);
  }
  if (args.length === 2 && option === "--file" && name.endsWith(".shi")) {
    return optimizeSource(readFileSync(name, "utf8"));
  }
  throw Error(usage);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { process.stdout.write(main(process.argv.slice(2))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
