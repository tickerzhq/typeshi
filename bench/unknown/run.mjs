#!/usr/bin/env node
// The languages of bench/nested once more, with both grammars the inventors have used so far taken away: marks that open and close, and marks that take a fixed number of parts.
//   node bench/unknown/run.mjs invent given-<name>   one model call
//   node bench/unknown/run.mjs learn given-<name>    six model calls, each stopped after thirty minutes
//   node bench/unknown/run.mjs grade                 no model: grades every saved answer again and prints the table
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ask, save } from "../wordless/run.mjs";
import { prompts, readInvention, seedOf } from "../nested/run.mjs";
import { train } from "../nested/world.mjs";
import { RULE, gate as unfencedGate, inventPrompt as unfencedPrompt, load, regrade as regradeRuns } from "../unfenced/run.mjs";

export const RUNS = join(dirname(fileURLToPath(import.meta.url)), "runs");
const MINUTES = 30, LIMIT = MINUTES * 60 * 1000;
export const ARMS = { veiled: 4, jumbled: 1, scrambled: 1 };

/** One count of parts for each mark, the same everywhere, under which every one of these programs is exactly one part, read from the front or from the back.
 *  Only behaviours that are a single choice or a single join are read (`one`), since a program made of several parts side by side fits any counts at all. */
export const one = train.map((t, k) => (t.length === 1 && ["pick", "both"].includes(t[0][0]) ? k : -1)).filter((k) => k >= 0);
export function counted(programs) {
  // A mark that is a whole program by itself takes nothing.
  const alone = new Map(programs.filter((p) => [...p].length === 1).map((p) => [p, 0])), read = one.map((k) => [...programs[k]]);
  const fit = (rows) => {
    const walk = (n, i, open, takes) => {
      if (n === rows.length) return takes;
      if (i === rows[n].length) return open === 0 ? walk(n + 1, 0, 1, takes) : null;
      if (open === 0) return null;
      const m = rows[n][i], left = rows[n].length - i - 1;
      for (const c of takes.has(m) ? [takes.get(m)] : [0, 1, 2, 3, 4]) { if (open - 1 + c > left) continue; const got = walk(n, i + 1, open - 1 + c, takes.has(m) ? takes : new Map(takes).set(m, c)); if (got) return got; }
      return null;
    };
    return walk(0, 0, 1, alone);
  };
  const say = (takes, where) => `${where}: ${[...takes].filter(([, c]) => c).map(([m, c]) => `${m} takes ${c}`).join(", ")}`, front = fit(read), back = fit(read.map((r) => [...r].reverse()));
  return [...(front ? [say(front, "from the front")] : []), ...(back ? [say(back, "from the back")] : [])];
}
export const MORE = `- No mark may take a fixed number of parts, whether they come after it, before it or on both sides. Knowing a mark must not be enough to know how many parts belong to it.
- People already write in those ways. Look for a way of putting parts together that nobody writes in yet.
`;
export const inventPrompt = (world) => { const p = unfencedPrompt(world), at = p.indexOf(RULE) + RULE.length; return p.slice(0, at) + MORE + p.slice(at); };
/** A mark that stands twice between three parts comes in twos and fences nothing. One that fences a part has to begin or end some program. */
export const between = (finding, programs) => { const m = finding.match(/(\S+) fences on both sides$/u)?.[1]; return Boolean(m) && !programs.some((p) => p.startsWith(m) || p.endsWith(m)); };
export const gate = (inv, world) => { const why = unfencedGate(inv, world).filter((w) => !between(w, inv.programs)); return why.some((w) => w.startsWith("wrong number")) ? why : [...why, ...counted(inv.programs).map((c) => `fixed counts, ${c}`)]; };
export const regrade = () => regradeRuns(RUNS, gate);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, run] = process.argv, dir = join(RUNS, run ?? ""), world = "given", stopped = `Stopped after ${MINUTES} minutes without an answer.`;
  if (cmd !== "grade" && !/^given-[a-z]+$/.test(run ?? "")) throw new Error("name the run given-<name>");
  if (cmd === "invent") {
    if (existsSync(dir)) throw new Error("that run exists; a refused one is kept");
    const prompt = inventPrompt(world), raw = await ask(prompt, LIMIT) ?? stopped; save(dir, "invent", prompt, raw);
    let failed; try { failed = gate(readInvention(raw, world), world); } catch (e) { failed = [e.message]; }
    console.log(failed.length ? `refused\n${failed.join("\n")}` : "passed the gate");
  } else if (cmd === "learn") {
    const { inv } = load(run, RUNS); if (gate(inv, world).length) throw new Error("this invention did not pass the gate");
    const text = prompts(inv, world, seedOf(run)), all = Object.entries(ARMS).flatMap(([arm, n]) => Array.from({ length: n }, (_, i) => [`${arm}-${i + 1}`, text[arm]])).filter(([f]) => !existsSync(join(dir, `${f}.raw.md`)));
    // A learner that writes past the longest answer allowed is over, like one that runs out of time. Any other failure is not saved, so running this again asks it again.
    await Promise.all(all.map(async ([f, p]) => { try { save(dir, f, p, await ask(p, LIMIT) ?? stopped); } catch (e) { if (/output token maximum/.test(e.message)) return save(dir, f, p, "Stopped after the longest answer allowed, without finishing it."); console.log(`${f} failed: ${e.message.slice(0, 300)}`); process.exitCode = 1; } }));
    console.table(regrade().filter((r) => r.run === run));
  } else console.log(process.argv.includes("--json") ? JSON.stringify(regrade(), null, 2) : (console.table(regrade()), ""));
}
