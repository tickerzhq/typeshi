// The jail, the grader and the score. Nothing here calls a model.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { rng, dice } from "./tasks/kit.mjs";
import LESSONS from "./tasks/lessons.mjs";
import PILOT from "./tasks/pilot.mjs";
import HARD from "./tasks/hard.mjs";
import HELD from "./tasks/held.mjs";
import { encode } from "../../site/node_modules/gpt-tokenizer/esm/encoding/o200k_base.js";

export const HERE = new URL("./", import.meta.url).pathname;
export const read = (p) => readFileSync(join(HERE, p), "utf8");
export const has = (p) => existsSync(join(HERE, p));
export const list = (p) => (has(p) ? readdirSync(join(HERE, p)).sort() : []);
export const sha = (s) => createHash("sha256").update(s).digest("hex");
export const tokens = (s) => encode(s, { disallowedSpecial: new Set() }).length;
export const SETS = { lessons: LESSONS, pilot: PILOT, hard: HARD, held: HELD };
const seedOf = (id) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 20261224);
const HIDDEN = 60;
/** Hidden inputs with their answers: 60 drawn by seed, then the edge cases. */
export const hidden = (t) => { const r = rng(seedOf(t.id)), d = dice(r); return [...Array.from({ length: HIDDEN }, () => t.gen(d)), ...t.edge].map((i) => [i, t.solve(structuredClone(i))]); };
/** Two examples a learner sees: drawn by another seed, each with an answer that shows something. */
export const examples = (t) => {
  const d = dice(rng(seedOf(t.id) + 7)), drawn = Array.from({ length: 40 }, () => t.gen(d)).map((i) => [i, t.solve(structuredClone(i))]).filter(([, o]) => o !== null);
  const full = drawn.filter(([, o]) => JSON.stringify(o).length > 4), all = full.length > 9 ? full : drawn;
  all.sort((a, b) => JSON.stringify(a).length - JSON.stringify(b).length);
  return [all[Math.floor(all.length * 0.35)], all[Math.floor(all.length * 0.6)]];
};
/** Equal as JSON values: the order of a record's keys does not matter. */
export const same = (a, b) => a === b || (a !== null && b !== null && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => Object.hasOwn(b, k) && same(a[k], b[k])));

// Interpreters and TypeScript answers are code a model wrote. The process that runs them gets no files, no other processes and no network.
export function jailed(code, input) {
  const node = [process.execPath, "--permission", "--stack-size=4000", "-e", code];
  const cmd = process.allowedNodeEnvironmentFlags.has("--allow-net") ? node : process.platform === "linux" ? ["unshare", "--user", "--map-root-user", "--net", ...node] : null;
  if (!cmd) throw new Error("this Node cannot deny the network to a model's code: use a version whose --permission has --allow-net");
  const r = spawnSync(cmd[0], cmd.slice(1), { input, encoding: "utf8", timeout: 600000, env: { PATH: process.env.PATH }, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(r.stderr || r.error?.message || "the jail did not finish");
  return r.stdout;
}
// Running out of steps or of time is one failure with one name, and after three of them the rest of the inputs are not run: the program has failed already.
const CHILD = `const slow=/timed out|too long|too many steps|ran too|step limit/i,late="ran out of time";const vm=require("vm");let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{const out=JSON.parse(t).map(({source,call,program,inputs})=>{let bad=0;return inputs.map(i=>{if(bad>2)return{err:late};try{const c=vm.createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}});vm.runInContext(source,c,{timeout:8000});c.__p=program;c.__i=JSON.stringify(i);const r=vm.runInContext("(()=>{try{const r="+call+";return JSON.stringify({ok:r===undefined?null:r})}catch(e){return JSON.stringify({err:String(e&&e.message||e).slice(0,160)})}})()",c,{timeout:8000}),o=typeof r==="string"?JSON.parse(r):{err:"no answer"};if(o.err&&slow.test(o.err)){bad++;return{err:late}}return o}catch(e){const m=String(e&&e.message||e).slice(0,160);if(slow.test(m)){bad++;return{err:late}}return{err:m}}})});process.stdout.write(JSON.stringify(out))})`;
/** Runs jobs of { source, call, program, inputs }. Each input gets a fresh context. */
export const execute = (jobs) => (jobs.length ? JSON.parse(jailed(CHILD, JSON.stringify(jobs))) : []);
const job = (lang, program, inputs) => lang === null ? { source: program, call: "solve(JSON.parse(__i))", program: "", inputs } : { source: lang, call: "run(__p,JSON.parse(__i))", program, inputs };

/** `### id` and one fenced block for each program in an answer. Read line by line: a `#` inside a block is part of the program, never a heading. */
export function blocks(raw) {
  const out = {}; let name = null, open = false, body = [];
  for (const l of raw.replace(/\r/g, "").split("\n")) {
    if (open) { if (/^```\s*$/.test(l)) { if (name !== null) out[name] = body.join("\n"); name = null; open = false; } else body.push(l); }
    else if (l.startsWith("```")) { open = true; body = []; }
    else if (l.trim()) name = l.match(/^#+ *`?([\w-]+)`?/)?.[1] ?? null;
  }
  return out;
}
/** The parser the first grading used. It could take a `#` line at the end of a program for a heading and lose its place. Kept to show the scores it gave. */
export const blocksFirst = (raw) => Object.fromEntries([...raw.replace(/\r/g, "").matchAll(/^#+ *`?([\w-]+)`?[^\n]*\n+```[^\n]*\n([\s\S]*?)\n?```/gm)].map((m) => [m[1], m[2]]));
/** Grades programs by behaviour. `lang` is an interpreter's source, or null for TypeScript. */
export function grade(tasks, programs, lang) {
  const jobs = [], rows = {}, at = [];
  for (const t of tasks) {
    let p = programs[t.id];
    if (p === undefined || !p.trim()) { rows[t.id] = { solved: false, tokens: 0, why: "no answer" }; continue; }
    const size = tokens(p.trim());
    if (lang === null) try { p = stripTypeScriptTypes(p.replace(/^export (default )?/gm, "")); } catch (e) { rows[t.id] = { solved: false, tokens: size, why: `does not parse: ${e.message.split("\n")[0].slice(0, 120)}` }; continue; }
    const h = hidden(t); jobs.push(job(lang, p, h.map((x) => x[0]))); at.push([t.id, h, size]);
  }
  execute(jobs).forEach((out, n) => {
    const [id, h, size] = at[n], wrong = out.map((o, i) => ("ok" in o && same(o.ok, h[i][1]) ? -1 : i)).filter((i) => i >= 0);
    const first = out[wrong[0]];
    rows[id] = { solved: wrong.length === 0, tokens: size, ...(wrong.length ? { why: `${wrong.length} of ${h.length} inputs wrong, first ${"err" in first ? `stopped: ${first.err}` : "a wrong value"}` } : {}) };
  });
  return Object.fromEntries(tasks.map((t) => [t.id, rows[t.id]]));
}
