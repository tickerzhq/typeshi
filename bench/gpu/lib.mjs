// Prompts, the box and the score. Nothing here calls a model. Tasks, prompts, grader and statistics are bench/solve's, at the commit protocol.json pins.
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";

export const HERE = new URL("./", import.meta.url).pathname;
export const ROOT = join(HERE, "../../");
export const WORK = join(HERE, ".work");
export const P = JSON.parse(readFileSync(join(HERE, "protocol.json"), "utf8"));
export const sha = (s) => createHash("sha256").update(s).digest("hex");
const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });

/** The folder of bench/solve as pinned: the one in this checkout if it is the same protocol, or else the pinned commit, unpacked beside this file. */
function solveFolder() {
  const here = join(ROOT, "bench/solve"), files = ["protocol.json", "amendments.json"];
  const same = (d) => files.every((f) => existsSync(join(d, f))) && sha(files.map((f) => readFileSync(join(d, f), "utf8")).join("")) === P.solve.rules;
  if (same(here)) return here;
  const root = join(WORK, `solve-${P.solve.commit.slice(0, 12)}`), dir = join(root, "bench/solve");
  if (!same(dir)) {
    try { git("cat-file", "-e", `${P.solve.commit}^{commit}`); } catch { git("fetch", "-q", "--depth=1", "origin", P.solve.commit); }
    const part = `${root}.${process.pid}`;
    mkdirSync(part, { recursive: true });
    execFileSync("tar", ["-x", "-C", part], { input: git("archive", P.solve.commit, "bench/solve", ".claude/agents") });
    symlinkSync(join(ROOT, "site"), join(part, "site"));
    rmSync(root, { recursive: true, force: true });
    try { renameSync(part, root); } catch (e) { if (!same(dir)) throw e; rmSync(part, { recursive: true, force: true }); } // another process was first
  }
  if (!same(dir)) throw new Error("bench/solve at the pinned commit is not the protocol pinned here");
  return dir;
}
export const SOLVE = solveFolder();
const run = await import(join(SOLVE, "run.mjs")), solve = await import(join(SOLVE, "lib.mjs")), stats = await import(join(SOLVE, "stats.mjs"));
if (run.drifted().length) throw new Error(`bench/solve changed after it was frozen: ${run.drifted().join(", ")}`);
export const { power } = stats;

/** Task names of a set: one of bench/solve's sets, or a list. */
const idsOf = (set) => (Array.isArray(set) ? set : solve.SETS[set].map((t) => t.id));
const taskOf = (id) => Object.values(solve.SETS).flat().find((t) => t.id === id);
/** The scrambled arm is graded on the interpreter of the generation whose primer was scrambled, as in bench/solve. */
const versionOf = (arm) => (arm === "scrambled" ? run.held().at(-1) : arm);

/** bench/solve's own learner prompt, asked for one task at a time: a reply of 24 programs does not fit these models' memory. */
export function prompt(arm, id) {
  solve.SETS.one = [taskOf(id)];
  try { return run.learnPrompt(arm, "one"); } finally { delete solve.SETS.one; }
}
const agent = readFileSync(join(SOLVE, "../../.claude/agents/cold-learner.md"), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "").trim();
/** Everything the runner needs for one model. Its hash leaves out the seeds, so a run finished in parts is one run. */
export function job(plan, model, seeds) {
  const fixed = { system: agent, prompts: plan.arms.flatMap((arm) => idsOf(plan.set).map((id) => ({ id: `${arm}/${id}`, text: prompt(arm, id) }))), model, sampling: { ...P.sampling, ...plan.sampling } };
  return { sha: sha(JSON.stringify(fixed)), ...fixed, engine: { ...P.engine, ...plan.engine }, seeds };
}
export const seedsOf = (plan) => Array.from({ length: plan.learners }, (_, i) => i + 1);

/** Learners saved for a model: seed to its answers. A file from another job is refused, not skipped. */
export function saved(dir, model, jobSha) {
  const learners = new Map(), heads = [];
  for (const f of existsSync(dir) ? readdirSync(dir).filter((f) => f.startsWith(`${model.name}-`) && f.endsWith(".jsonl.gz")).sort() : []) {
    const [head, ...rows] = gunzipSync(readFileSync(join(dir, f))).toString("utf8").trimEnd().split("\n").map((l) => JSON.parse(l));
    if (head.job !== jobSha || head.model !== model.id || head.revision !== model.revision) throw new Error(`${f} answers another job`);
    heads.push(head);
    for (const r of rows) { if (!learners.has(r.seed)) learners.set(r.seed, {}); learners.get(r.seed)[r.prompt] ??= r; }
  }
  return { learners, heads };
}

/** Bubblewrap's arguments: no network, no environment, no home and no repository in view but the grader, all of it read-only. */
export function box(...cmd) {
  const tok = realpathSync(join(ROOT, "site/node_modules/gpt-tokenizer")), node = realpathSync(process.execPath);
  return ["--unshare-all", "--die-with-parent", "--new-session", "--clearenv", "--setenv", "PATH", "/usr/bin:/bin",
    ...["/usr", "/bin", "/lib", "/lib64"].flatMap((p) => ["--ro-bind-try", p, p]), "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp",
    "--ro-bind", node, "/node", "--ro-bind", SOLVE, "/w/bench/solve", "--ro-bind", tok, "/w/site/node_modules/gpt-tokenizer", "--ro-bind", join(HERE, "worker.mjs"), "/w/worker.mjs",
    "--chdir", "/tmp", "--", "/node", "--no-warnings", ...cmd];
}
function boxed(input) {
  return new Promise((ok, no) => {
    const c = spawn("bwrap", box("/w/worker.mjs", "/w/bench/solve"), { stdio: ["pipe", "pipe", "pipe"] });
    let o = "", e = "", late = false;
    const timer = setTimeout(() => { late = true; c.kill("SIGKILL"); }, 1_800_000);
    c.on("error", (x) => { clearTimeout(timer); no(new Error(`model-written code runs only in bubblewrap, and it did not start here: ${x.message}`)); });
    c.stdout.on("data", (d) => (o += d)); c.stderr.on("data", (d) => (e += d)); c.stdin.on("error", () => {});
    c.on("close", (code) => { clearTimeout(timer); if (late) return no(new Error("the box ran out of time")); if (code !== 0) return no(new Error(`the box failed: ${e.trim().slice(-600)}`)); ok(JSON.parse(o)); });
    c.stdin.end(JSON.stringify(input));
  });
}
/** Grades learners of one arm, each { task: raw answer }, a few at a time in boxes side by side. */
export async function grade(arm, set, learners) {
  const { source } = run.versionOf(versionOf(arm)), ids = idsOf(set), parts = [], out = [];
  for (let i = 0; i < learners.length; i += 5) parts.push([i, learners.slice(i, i + 5)]);
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, async () => {
    while (parts.length) { const [i, some] = parts.shift(); (await boxed({ source, set: ids, learners: some })).forEach((r, k) => (out[i + k] = r)); }
  }));
  return out;
}

const kind = (why) => (why === "no answer" || why === "cut off" ? why : /inputs wrong/.test(why) ? (/stopped/.test(why) ? "stopped" : "wrong value") : why.split(":")[0]);
/** Grades every saved answer of a run. Only learners that every arm has are counted. */
export async function results(plan, dir) {
  const out = { run: plan.name, protocol: P.protocol, set: plan.set, arms: plan.arms, models: {} };
  for (const model of plan.models) {
    const ids = idsOf(plan.set), j = job(plan, model, []), { learners, heads } = saved(dir, model, j.sha);
    const seeds = seedsOf(plan).filter((s) => learners.has(s) && j.prompts.every((p) => learners.get(s)[p.id])), arms = {}, rows = {};
    if (!seeds.length) continue;
    for (const arm of plan.arms) {
      const answers = seeds.map((s) => ids.map((id) => learners.get(s)[`${arm}/${id}`]));
      const got = (rows[arm] = await grade(arm, plan.set, answers.map((a) => Object.fromEntries(a.map((r, i) => [ids[i], r.finish === "length" ? "" : r.text])))));
      // An answer cut off at max_tokens is not solved, whatever it held by then, and was not given to the grader.
      answers.forEach((a, n) => a.forEach((r, i) => { if (r.finish === "length") got[n][ids[i]] = { solved: false, tokens: 0, why: "cut off" }; }));
      const all = got.flatMap((r) => Object.values(r)), why = {};
      for (const r of all) if (!r.solved) why[kind(r.why)] = (why[kind(r.why)] ?? 0) + 1;
      arms[arm] = { solved: all.filter((r) => r.solved).length, of: all.length, perTask: Object.fromEntries(ids.map((id) => [id, got.filter((r) => r[id].solved).length])), failures: why, tokensOut: answers.flat().reduce((n, r) => n + r.tokens_out, 0) };
    }
    const comparisons = (plan.compare ?? []).map(([a, b]) => {
      const c = stats.compare(`${a} against ${b}`, { learners: rows[a] }, { learners: rows[b] }), rate = (x) => arms[x].solved / arms[x].of;
      return { ...c, points: +(100 * (rate(a) - rate(b))).toFixed(1), verdict: seeds.length < plan.learners ? "unfinished" : Math.max(rate(a), rate(b)) < P.floor ? "at the floor" : c.p >= 0.05 ? "not told apart" : c.difference > 0 ? "better" : "worse" };
    });
    out.models[model.name] = { model: model.id, revision: model.revision, learners: seeds.length, engine: heads[0].engine, device: heads[0].device, dtype: heads[0].dtype, arms, comparisons };
  }
  const names = Object.keys(out.models), full = names.length === plan.models.length;
  // One model is one family. A result is claimed only when two of them give it.
  out.claims = (plan.compare ?? []).map(([a, b], i) => { const v = names.map((n) => out.models[n].comparisons[i].verdict), n = (x) => v.filter((y) => y === x).length; return { what: `${a} against ${b}`, verdict: !full || v.includes("unfinished") ? "unfinished" : n("better") >= P.agree && !n("worse") ? "better" : n("worse") >= P.agree && !n("better") ? "worse" : "not shown" }; });
  return out;
}
