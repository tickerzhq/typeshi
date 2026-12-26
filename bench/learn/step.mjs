#!/usr/bin/env node
// The steps of the learning job that need no model.
//   node bench/learn/step.mjs prep <folder>            the start's lessons, each round's tasks and the exam
//   node bench/learn/step.mjs grade <folder> <round>   runs the tries of a round and writes what each arm learns next
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import "./round.mjs";
import { ROOT } from "../gpu/lib.mjs";
import { FRESH, SYSTEM, base, prompt, sha } from "../loop/kit.mjs";
import { boxed, learnPrompt, programOf } from "../train/data.mjs";
import { heldOut, setOf, split } from "../train/prep.mjs";
const HERE = new URL("./", import.meta.url).pathname, L = JSON.parse(readFileSync(join(HERE, "learn.json"), "utf8")), RUNS = join(HERE, "../train/runs-2"), TOCK = base("g1b");
const gz = (f) => gunzipSync(readFileSync(join(RUNS, f))).toString().trim().split("\n").map((l) => JSON.parse(l)), rows = (f) => { const s = readFileSync(f, "utf8").trim(); return s ? s.split("\n").map((l) => JSON.parse(l)) : []; }, save = (f, xs) => writeFileSync(f, xs.map((x) => JSON.stringify(x) + "\n").join(""));

/** Which practice task goes where, by a hash of its id alone. */
export function parts(ids, { start_tasks, rounds, round_tasks }) {
  const at = [...ids].sort((a, b) => (sha(`learn ${a}`) < sha(`learn ${b}`) ? -1 : 1)), need = start_tasks + rounds * round_tasks; if (at.length < need) throw new Error(`${at.length} practice tasks, ${need} needed`);
  return { start: at.slice(0, start_tasks), rounds: Array.from({ length: rounds }, (_, r) => at.slice(start_tasks + r * round_tasks, start_tasks + (r + 1) * round_tasks)) };
}
/** The programs an arm may learn: different ones only, `most` a task, first programs before second ones, then by a hash. */
export const pick = (ids, right, most) => ids.flatMap((id) => [...new Set((right[id] ?? []).map((p) => p.trim()))].slice(0, most).map((program, k) => ({ id, k, program }))).sort((a, b) => a.k - b.k || (sha(`order ${a.id} ${a.k}`) < sha(`order ${b.id} ${b.k}`) ? -1 : 1));
/** Both arms cut to the same number of programs. */
export const even = (a, b) => { const n = Math.min(a.length, b.length); return [a.slice(0, n), b.slice(0, n)]; };
/** Several tasks to a chat, never one twice: an earlier answer to it would be there to copy. */
export function chats(picks, task, size) {
  const out = []; for (const p of picks) { const c = out.find((c) => c.length < size && !c.some((q) => q.id === p.id)); if (c) c.push(p); else out.push([p]); }
  return out.map((c) => ({ tasks: c.map((p) => p.id), messages: [{ role: "system", content: SYSTEM }, ...c.flatMap((p, i) => { const t = task[p.id], q = learnPrompt(TOCK, t); return [{ role: "user", content: i ? q.slice(q.lastIndexOf(`\n## ${t.name}\n`) + 1) : q }, { role: "assistant", content: `### ${t.name}\n\`\`\`\n${p.program}\n\`\`\`` }]; })] }));
}
function load() {
  const tasks = gz("tasks.jsonl.gz"), tries = gz("tries.jsonl.gz"), { train, held } = split(tasks, tries), right = {};
  for (const r of tries) if (r.solved && r.lang === "tock") (right[r.task] ??= []).push(r.program);
  return { task: Object.fromEntries(tasks.map((t) => [t.id, t])), train: train.map((t) => t.id), held, right };
}

/**
 * Runs programs a model wrote. bubblewrap where the machine allows it. Kaggle's does not, so there the grader's own jail stands alone:
 * Node's permission model with no files, no other processes and no network, eight seconds a run. Without either this stops. BOX=node picks the second one, to test it.
 */
let how; export async function box(jobs) {
  how ??= process.env.BOX !== "node" && spawnSync("bwrap", ["--unshare-all", "--ro-bind", "/", "/", "/bin/true"]).status === 0 ? "bubblewrap" : process.allowedNodeEnvironmentFlags.has("--allow-net") ? "node" : "none";
  if (how === "none") throw new Error("no box for a model's code: install bubblewrap, or use a Node whose --permission also denies the network");
  if (how === "bubblewrap") return boxed(jobs);
  if (!existsSync("/w/bench/solve/lib.mjs") || realpathSync("/w") !== realpathSync(ROOT)) throw new Error(`worker.mjs reads the grader from /w: link /w to ${ROOT}`);
  const c = spawn(process.execPath, ["--no-warnings", "/w/bench/train/worker.mjs"], { stdio: ["pipe", "pipe", "ignore"], env: { PATH: process.env.PATH }, cwd: "/" });
  return new Promise((ok, no) => { let o = ""; const t = setTimeout(() => c.kill("SIGKILL"), 240_000); c.stdout.setEncoding("utf8").on("data", (d) => (o += d)); c.stdin.on("error", () => {}); c.on("error", no); c.on("close", (code) => { clearTimeout(t); if (code === 0) ok(JSON.parse(o)); else no(new Error("the box failed")); }); c.stdin.end(JSON.stringify(jobs)); });
}
/** The box runs and tells right from wrong, or this throws. Without it a machine with no box would count every answer as wrong. */
let proved; const works = () => (proved ??= box(["return input", "return null"].map((body) => ({ source: TOCK.source, program: `fn main(input) { ${body} }`, cases: [[1, 1], [[2], [2]]] }))).then(([a, b]) => { if (!a.solved || b.solved) throw new Error("the grader does not tell right from wrong on this machine"); }));
/** Every job graded. A program that stops the box is graded alone, so it cannot take others with it. */
export async function gradeAll(jobs) {
  await works();
  const out = new Array(jobs.length); let next = 0; const one = (j) => box([j]).then((r) => r[0], () => ({ solved: false, why: "stopped the grader" }));
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism()) }, async () => { while (next < jobs.length) { const at = next, part = jobs.slice(at, (next += 24)); const got = await box(part).catch(() => Promise.all(part.map(one))); got.forEach((g, i) => (out[at + i] = g)); } }));
  return out;
}

function prep(dir) {
  mkdirSync(dir, { recursive: true }); const { task, train, held, right } = load(), dry = process.env.DRY === "1", P = parts(train, L), few = (xs) => (dry ? xs.slice(0, 3) : xs), row = (set) => (t) => ({ set, task: t.id, name: t.name, system: SYSTEM, text: learnPrompt(TOCK, t) });
  for (const id of [P.start, ...P.rounds].flat()) if (heldOut(id)) throw new Error(`${id} is an exam task`);
  save(join(dir, "learn-start.jsonl"), chats(pick(few(P.start), right, L.start_programs), task, L.programs_a_chat));
  P.rounds.forEach((ids, r) => save(join(dir, `ask-${r + 1}.jsonl`), few(ids).map((id) => row(`round ${r + 1}`)(task[id]))));
  save(join(dir, "exam.jsonl"), [...few(held).map((t) => row(setOf(t.id))(t)), ...few(FRESH).map((t) => ({ set: "fresh", task: t.id, name: t.id, system: SYSTEM, text: prompt(TOCK, t.id) }))]);
  console.log(JSON.stringify({ start: few(P.start).length, rounds: P.rounds.map((x) => few(x).length), exam: few(held).length, fresh: few(FRESH).length }));
}

async function grade(dir, r) {
  const { task, right } = load(), dry = process.env.DRY === "1", tries = rows(join(dir, `tries-${r}.jsonl`)), ids = rows(join(dir, `ask-${r}.jsonl`)).map((t) => t.task), n = dry ? 2 : L.tries;
  if (tries.length !== ids.length * n) throw new Error(`${tries.length} tries, not ${ids.length * n}`);
  const job = (id, program) => ({ source: TOCK.source, program: program ?? "", cases: task[id].cases });
  // The grader proves itself on this machine first: known right programs pass, and an empty answer from the same place fails.
  const known = ids.slice(0, 12), proof = await gradeAll(known.flatMap((id) => [job(id, right[id][0]), job(id, "fn main(input) { return null }")]));
  if (!proof.every((g, i) => g.solved === (i % 2 === 0))) throw new Error("the grader does not agree with known answers on this machine");
  // The tiny model of a dry run solves nothing, so its first try at each task is swapped for a right program. Never in a real run.
  const programs = tries.map((t) => (dry && t.learner === 1 ? right[t.task][0] : programOf(task[t.task].name, t))), got = await gradeAll(tries.map((t, i) => job(t.task, programs[i]))), own = {};
  tries.forEach((t, i) => { if (got[i].solved) (own[t.task] ??= []).push(programs[i]); });
  const mine = pick(ids, own, L.programs_a_task), theirs = pick(ids, right, L.programs_a_task), [a, b] = even(mine, theirs), why = {};
  for (const [i, g] of got.entries()) if (!g.solved) { const w = tries[i].finish === "length" ? "cut off" : g.why.split(":")[0]; why[w] = (why[w] ?? 0) + 1; }
  save(join(dir, `learn-try-${r}.jsonl`), chats(a, task, L.programs_a_chat)); save(join(dir, `learn-copy-${r}.jsonl`), chats(b, task, L.programs_a_chat));
  save(join(dir, `graded-${r}.jsonl`), tries.map((t, i) => ({ task: t.task, learner: t.learner, solved: got[i].solved, why: got[i].why ?? null, program: programs[i] ?? null })));
  const count = { round: r, box: how, planted: dry, tasks: ids.length, tries: tries.length, right: got.filter((g) => g.solved).length, tasksSolved: Object.keys(own).length, why, programsEach: a.length, tasksLearned: { try: new Set(a.map((p) => p.id)).size, copy: new Set(b.map((p) => p.id)).size } };
  writeFileSync(join(dir, `count-${r}.json`), JSON.stringify(count) + "\n"); console.log(JSON.stringify(count));
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(new URL(import.meta.url).pathname)) { const [what, dir, r] = process.argv.slice(2); if (what === "prep") prep(dir); else if (what === "grade") await grade(dir, Number(r)); else throw new Error("prep or grade"); }
