// Contrapuntal pairs (arXiv 2610.30059): two views whose errors should not correlate. The model writes the
// same task independently in each view; the intent is accepted only when both parse to the same tree.
// What matters is (a) precision of accepted answers against the truth and (b) the error correlation.
import { CORPUS, same } from "./tree.mjs";

/** rows: [{ task, a: tree|null, b: tree|null }] against CORPUS truths by task name. */
export function pairReport(rows, truths = CORPUS) {
  const truth = Object.fromEntries(truths.map((t) => [t.name, t]));
  let n11 = 0, n10 = 0, n01 = 0, n00 = 0; // [aWrong][bWrong]
  let accepted = 0, acceptedCorrect = 0, aOk = 0;
  for (const r of rows) {
    const t = truth[r.task];
    const aw = !(r.a && same(r.a, t)), bw = !(r.b && same(r.b, t));
    if (aw && bw) n11++; else if (aw) n10++; else if (bw) n01++; else n00++;
    if (!aw) aOk++;
    if (r.a && r.b && same(r.a, r.b)) { accepted++; if (same(r.a, t)) acceptedCorrect++; }
  }
  const n = rows.length;
  const den = Math.sqrt((n11 + n10) * (n01 + n00) * (n11 + n01) * (n10 + n00));
  const phi = den === 0 ? null : (n11 * n00 - n10 * n01) / den; // error correlation, null when a view never or always errs
  return {
    tasks: n, accepted, precisionAccepted: accepted ? acceptedCorrect / accepted : null, singleViewAccuracy: n ? aOk / n : null,
    bothWrong: n11, onlyAWrong: n10, onlyBWrong: n01, errorPhi: phi,
  };
}
