// Real, model-free check of the three views over the money tree:
//   1. every shipped view reads back to the same tree, on good and bad programs alike
//   2. English, code and machine agree: english -> tree -> code -> tree -> machine -> tree is the same tree
//   3. the code view and the compiler agree: good trees pass `typeshi check`, and each bad tree is refused
//      with the code for the property it breaks (owners SHI001, units SHI002/SHI007, conservation SHI006)
import { BASE, CORPUS, NEGATIVES, render, parse, renderCode, parseCode, renderMachine, parseMachine, roundTrips, same } from "./tree.mjs";
import { checkerAgrees } from "./check.mjs";

export function roundtripSuite() {
  const trees = [...CORPUS, ...NEGATIVES.map((n) => n.tree)];
  const rows = Object.values(BASE).map((v) => {
    const r = roundTrips(v, trees);
    return { view: v.id, programs: trees.length, lossless: r.ok, failures: r.failures };
  });
  const crossFail = trees.filter((t) => {
    const viaEnglish = parse(render(t, BASE.english), BASE.english);
    const viaCode = parseCode(renderCode(viaEnglish, BASE.code), BASE.code);
    const viaMachine = parseMachine(renderMachine(viaCode, BASE.machine), BASE.machine);
    return !same(viaMachine, t);
  }).map((t) => t.name);
  const ck = checkerAgrees(BASE.code);
  return {
    mode: "real",
    summary: {
      views: rows.length, allLossless: rows.every((r) => r.lossless), crossViewFailures: crossFail.length, programs: trees.length,
      goodPass: ck.good.filter((g) => g.passes).length, good: ck.good.length, badRefused: ck.bad.filter((b) => b.matched).length, bad: ck.bad.length, checkerAgrees: ck.ok,
    },
    views: rows,
    crossViewFailures: crossFail,
    checker: { good: ck.good, bad: ck.bad },
  };
}
