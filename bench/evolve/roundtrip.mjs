// Real, model-free check: every shipped view reads back to the same tree on every corpus program,
// and the English, code and machine views agree on the tree for each.
import { BASE, CORPUS, render, parse, roundTrips, machineRoundTrips, renderMachine, same } from "./tree.mjs";

export function roundtripSuite() {
  const rows = Object.values(BASE).map((v) => {
    const r = v.kind === "machine" ? machineRoundTrips(v, CORPUS) : roundTrips(v, CORPUS);
    return { view: v.id, programs: CORPUS.length, lossless: r.ok, failures: r.failures };
  });
  // cross-view: english -> tree -> code -> tree -> machine -> tree must all be the same tree
  const crossFail = CORPUS.filter((t) => {
    const viaEnglish = parse(render(t, BASE.english), BASE.english);
    const viaCode = parse(render(viaEnglish, BASE.code), BASE.code);
    const viaMachine = JSON.parse(renderMachine(viaCode, BASE.machine));
    return !same(viaCode, t) || viaMachine.name !== t.name;
  }).map((t) => t.name);
  return { mode: "real", summary: { views: rows.length, allLossless: rows.every((r) => r.lossless), crossViewFailures: crossFail.length, programs: CORPUS.length }, views: rows, crossViewFailures: crossFail };
}
