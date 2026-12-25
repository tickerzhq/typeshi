// What the thinking test and the loop share: versions of the language, the learner's prompt, the asker and the box.
import { readFileSync, realpathSync } from "node:fs";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { ROOT, SOLVE, sha } from "../gpu/lib.mjs";
import { read } from "../gpu/bedrock.mjs";
import FRESH from "./tasks.mjs";

export { FRESH, sha };
export const HERE = new URL("./", import.meta.url).pathname;
const solveLib = await import(join(SOLVE, "lib.mjs")), run = await import(join(SOLVE, "run.mjs"));
export const { SETS, examples, tokens } = solveLib, { signFlip } = await import(join(SOLVE, "stats.mjs"));
export const taskOf = (id) => [...Object.values(SETS).flat(), ...FRESH].find((t) => t.id === id);
/**
 * bench/gpu's reading rule and one case more, found after the answers were in: a model that forgets the opening fence but writes the closing one.
 * What stands between the task's name and that fence is the program. The rule is the same for every language and version.
 */
export function fenced(id, raw) {
  const r = read(id, raw), m = r === raw && raw.replace(/\r/g, "").trim().match(new RegExp(`^#+ *\`?${id}\`?[^\\n]*\\n([\\s\\S]*?)\\n\`\`\`$`));
  return m && !/^```/m.test(m[1]) ? `### ${id}\n\`\`\`\n${m[1]}\n\`\`\`` : r;
}
const text = (p) => readFileSync(join(SOLVE, p), "utf8").trim();
export const SYSTEM = readFileSync(join(ROOT, ".claude/agents/cold-learner.md"), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "").trim();

/** A version of the language: { source, primer, lessons }. TypeScript has no interpreter of its own, so its source is null. */
export const base = (arm) => { const v = run.versionOf(arm); return { source: v.source, primer: arm === "ts" ? text("typescript.md") : text(`runs/${arm}/primer.raw.md`), lessons: v.lessons }; };
/** bench/solve's learner prompt, word for word (a test holds the two together), for any version and one task. */
export function prompt(v, id) {
  const t = taskOf(id), F = "```";
  return `${v.primer}\n\n# Three worked programs\n\n${SETS.lessons.map((l) => `## ${l.id}\n${l.text}\n${F}\n${v.lessons[l.id].trim()}\n${F}`).join("\n\n")}

# Your task

Write 1 programs ${v.source === null ? "in TypeScript, as described above" : "in the language above"}. You have one try and nothing to run. Each program is run on about 60 inputs you do not see, edge cases included, and counts only if every answer is right. Each task gives its rules and two examples as input => output. "null" in a task is the empty value, records are written {"key": value}, and all numbers are whole.

Answer with, for each task, a line \`### name\` (the task's name) and then one fenced block holding the whole program. Nothing else.

## ${t.id}\n${t.text}\n${examples(t).map(([i, o]) => `${JSON.stringify(i)} => ${JSON.stringify(o)}`).join("\n")}
`;
}

/** Starts ask.py. The returned function asks one question and gives its answer, or throws. */
export function asker(cap) {
  const c = spawn(process.env.PYTHON ?? "python3", [join(HERE, process.env.ASK ?? "ask.py"), String(cap)], { stdio: ["pipe", "pipe", "inherit"] }), open = new Map();
  let n = 0, spent = 0, gone = null;
  createInterface({ input: c.stdout }).on("line", (l) => { const r = JSON.parse(l), w = open.get(r.id); open.delete(r.id); spent += r.usd ?? 0; if (r.error) w.no(new Error(r.error)); else w.ok(r); });
  c.on("close", (code) => { gone = new Error(`the asker ended (${code})`); for (const w of open.values()) w.no(gone); });
  c.stdin.on("error", () => {});
  const ask = (model, system, textIn, sampling) => new Promise((ok, no) => { if (gone) return no(gone); const id = ++n; open.set(id, { ok, no }); c.stdin.write(JSON.stringify({ id, model, system, text: textIn, sampling }) + "\n"); });
  return Object.assign(ask, { spent: () => spent, end: () => c.stdin.end() });
}

/** Code a model wrote runs only here: bubblewrap with no network, no environment, no home and nothing of the repository but the grader, read-only. */
function boxed(jobs) {
  const tok = realpathSync(join(ROOT, "site/node_modules/gpt-tokenizer")), node = realpathSync(process.execPath), ro = (a, b) => ["--ro-bind", a, b];
  const c = spawn("bwrap", ["--unshare-all", "--die-with-parent", "--new-session", "--clearenv", "--setenv", "PATH", "/usr/bin:/bin", ...["/usr", "/bin", "/lib", "/lib64"].flatMap((p) => ["--ro-bind-try", p, p]),
    "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp", ...ro(node, "/node"), ...ro(SOLVE, "/w/bench/solve"), ...ro(tok, "/w/site/node_modules/gpt-tokenizer"), ...ro(join(HERE, "tasks.mjs"), "/w/bench/loop/tasks.mjs"), ...ro(join(HERE, "worker.mjs"), "/w/bench/loop/worker.mjs"),
    "--chdir", "/tmp", "--", "/node", "--no-warnings", "/w/bench/loop/worker.mjs"], { stdio: ["pipe", "pipe", "pipe"] });
  return new Promise((ok, no) => {
    let o = "", e = "", late = false; const timer = setTimeout(() => { late = true; c.kill("SIGKILL"); }, 900_000);
    c.on("error", (x) => { clearTimeout(timer); no(new Error(`the box did not start: ${x.message}`)); }); c.stdin.on("error", () => {});
    c.stdout.setEncoding("utf8").on("data", (d) => (o += d)); c.stderr.on("data", (d) => (e += d));
    c.on("close", (code) => { clearTimeout(timer); if (late) no(new Error("the box ran out of time")); else if (code) no(new Error(`the box failed: ${e.trim().slice(-400)}`)); else ok(JSON.parse(o)); });
    c.stdin.end(JSON.stringify(jobs));
  });
}
let busy = 0; const line = [];
const turn = () => new Promise((ok) => { const go = () => { busy++; ok(); }; if (busy < Math.max(1, availableParallelism())) go(); else line.push(go); });
async function inBox(jobs) { await turn(); try { return await boxed(jobs); } finally { busy--; line.shift()?.(); } }

/** Why a version may not be taught, or []. */
export async function gate(v) {
  if (tokens(v.primer) > 2500) return [`the primer has ${tokens(v.primer)} tokens, and 2500 are allowed`];
  try { return (await inBox([{ source: v.source, gate: v.lessons }]))[0]; } catch (e) { return [`the interpreter could not be run: ${e.message.slice(0, 200)}`]; }
}
/** Grades answers [{ task, text, finish }] of one version. Cut off is not solved. A program without its fence is read by bench/gpu's one rule. */
export async function grade(v, answers) {
  const parts = []; for (let i = 0; i < answers.length; i += 12) parts.push(answers.slice(i, i + 12));
  const rows = await Promise.all(parts.map(async (p) => {
    const job = (xs) => inBox([{ source: v.source, answers: xs.map((a) => [a.task, a.finish === "length" ? "" : fenced(a.task, a.text)]) }]);
    try { return (await job(p))[0]; } catch { return (await Promise.all(p.map((a) => job([a]).then((r) => r[0][0], () => ({ solved: false, tokens: 0, why: "stopped the grader" }))))); }
  }));
  return rows.flat().map((r, i) => (answers[i].finish === "length" ? { solved: false, tokens: 0, why: "cut off" } : r));
}
/** Where a program first goes wrong: { input, right, gave }, or null. */
export const explain = (v, a) => inBox([{ source: v.source, explain: [a.task, fenced(a.task, a.text)] }]).then((r) => r[0], () => null);
