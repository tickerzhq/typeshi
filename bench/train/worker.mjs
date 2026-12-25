// Runs inside the box: makes the inputs and answers of tasks a model wrote, and grades programs on them. Jobs on stdin, results on stdout.
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const { execute, same, tokens } = await import("/w/bench/solve/lib.mjs"), jobs = JSON.parse(readFileSync(0, "utf8"));
// The jail joins its input chunk by chunk, so everything goes in as ASCII and is parsed again on the other side.
const ascii = (x) => JSON.stringify(x).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
const KIT = `const __rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const __dice = (r) => { const int = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = (xs) => xs[int(0, xs.length - 1)], list = (a, b, f) => Array.from({ length: int(a, b) }, (_, i) => f(i)), shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }; return { int, pick, list, shuffle, chance: (p) => r() < p }; };
`;
const MAKE = `;function __make(seed) { const d = __dice(__rng(seed)), copy = (x) => JSON.parse(JSON.stringify(x)), xs = Array.from({ length: 62 }, () => copy(gen(d))).concat(copy(edge)); return xs.map((x) => { const a = copy(solve(copy(x))), b = copy(solve(copy(x))); if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error("two answers to one input"); return [x, a]; }); }`;
const whole = (v) => (typeof v === "number" ? Number.isSafeInteger(v) : Array.isArray(v) ? v.every(whole) : v && typeof v === "object" ? Object.values(v).every(whole) : v !== undefined);
process.stdout.write(JSON.stringify(jobs.map((j) => {
  try {
    if (j.make !== undefined) {
      const r = execute([{ source: `${KIT}${j.make}${MAKE}`, call: "__make(JSON.parse(__i))", program: "", inputs: [j.seed] }])[0][0]; if (r.err) return { why: `stopped: ${r.err}` };
      const cases = r.ok, answers = new Set(cases.map((c) => JSON.stringify(c[1])));
      if (!cases.every((c) => whole(c))) return { why: "numbers that are not whole" };
      if (new Set(cases.map((c) => JSON.stringify(c[0]))).size < 30) return { why: "too few different inputs" };
      if (answers.size < 10) return { why: "too few different answers" };
      if (cases.some((c) => JSON.stringify(c).length > 1500)) return { why: "inputs too long" };
      return { cases };
    }
    let p = j.program; if (!p?.trim()) return { solved: false, why: "no answer" }; const size = tokens(p.trim());
    if (j.source === null) try { p = stripTypeScriptTypes(p.replace(/^export (default )?/gm, "")); } catch { return { solved: false, why: "does not parse", tokens: size }; }
    const r = execute([{ source: j.source ?? JSON.parse(ascii(p)), call: j.source === null ? "solve(JSON.parse(JSON.parse(__i)))" : "run(JSON.parse(__p),JSON.parse(JSON.parse(__i)))", program: ascii(p), inputs: j.cases.map((c) => ascii(c[0])) }])[0];
    const bad = r.findIndex((o, i) => !("ok" in o && same(o.ok, j.cases[i][1]))); return bad < 0 ? { solved: true, tokens: size } : { solved: false, tokens: size, why: "err" in r[bad] ? `stopped: ${r[bad].err}` : "a wrong value" };
  } catch (e) { return j.make !== undefined ? { why: `stopped the grader: ${String(e.message).slice(0, 120)}` } : { solved: false, why: "stopped the grader" }; }
})));
