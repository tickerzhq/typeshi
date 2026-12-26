#!/usr/bin/env node
// The languages of bench/nested again, with one rule more: nothing in them may open and close.
//   node bench/unfenced/run.mjs invent <world>-<name>   one model call. Worlds: given, free
//   node bench/unfenced/run.mjs learn <world>-<name>    seven model calls, each stopped after fifteen minutes
//   node bench/unfenced/run.mjs grade                   no model: grades every saved answer again and prints the table
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ask, execute, same, save, veil, wordless } from "../wordless/run.mjs";
import { gate as nestedGate, inventPrompt as nestedPrompt, meanings, prompts, readInvention, seedOf } from "../nested/run.mjs";
import { held, hidden } from "../nested/world.mjs";
import { readAnswer } from "../nested/families.mjs";

const RUNS = join(dirname(fileURLToPath(import.meta.url)), "runs"), N = held.length, LIMIT = 15 * 60 * 1000;
export const ARMS = { veiled: 4, jumbled: 1, scrambled: 1, source: 1 };

/** Marks that open and close. One mark that, in every program, is matched one for one by an earlier mark out of some set (or by a later one), or
 *  that fences a part on both sides. A mark counts only where at least three programs use it: in one or two, a match can be chance. */
export function fences(programs) {
  const rows = programs.map((p) => [...p]), marks = [...new Set(rows.flat())], count = (row, m) => row.filter((c) => c === m).length, found = [];
  const paired = (rs, close) => {
    // A mark can be one of the openers only if it is never there more often than the closer.
    const can = marks.filter((m) => m !== close && rs.every((r) => count(r, m) <= count(r, close)) && rs.some((r) => count(r, m)));
    const fits = (open) => rs.every((r) => { let deep = 0; for (const c of r) { if (open.has(c)) deep++; else if (c === close && --deep < 0) return false; } return deep === 0; });
    const grow = (i, open) => { if (open.size && fits(open)) return [...open]; if (i === can.length) return null; const more = grow(i + 1, new Set([...open, can[i]])); return more ?? grow(i + 1, open); };
    return grow(0, new Set());
  };
  for (const m of marks) {
    if (rows.filter((r) => r.includes(m)).length < 3) continue;
    const before = paired(rows, m), after = paired(rows.map((r) => [...r].reverse()), m);
    if (before) found.push(`${m} closes ${before.join(" ")}`); if (after) found.push(`${m} opens ${after.join(" ")}`);
    if (rows.every((r) => count(r, m) % 2 === 0)) found.push(`${m} fences on both sides`);
  }
  return found;
}
export const RULE = "- Nothing may open and close. No brackets of any kind, in any disguise: no mark that has to be matched by another mark later on, no mark that says where a part ends, and no mark that fences a part on both sides. How far a part reaches has to be plain some other way, and that way is yours to invent.\n";
export const inventPrompt = (world) => { const p = nestedPrompt(world), at = p.indexOf("- Another mind will learn"); return p.slice(0, at) + RULE + p.slice(at); };
export const gate = (inv, world) => [...nestedGate(inv, world), ...fences([...inv.programs, ...inv.exam]).map((f) => `brackets: ${f}`)];

/** Right on every hidden list. Where the programs do not finish together each is run by itself, so an endless one costs only its own question. */
export function gradeAnswer(inv, world, seed, arm, raw) {
  const v = veil(inv, seed), list = readAnswer(raw), wrote = Array.from({ length: N }, (_, k) => (typeof list[k] !== "string" ? "" : arm === "source" ? list[k] : v.show(list[k]))), want = meanings(inv, world).hide;
  const go = (ks) => { const out = execute(inv.source, ks.flatMap((k) => hidden(k).map((l) => [wrote[k], l]))); let at = 0; return ks.map((k) => { const got = hidden(k).map(() => out[at++]); return wordless(wrote[k]) && same(got, want[k]); }); };
  const all = wrote.map((_, k) => k); let ok;
  try { ok = go(all); } catch { ok = all.map((k) => { try { return go([k])[0]; } catch { /* floor: a program that does not finish is wrong */ return false; } }); }
  return { ok, answered: wrote.filter(Boolean).length };
}
export const load = (run, runs = RUNS) => { const world = run.split("-")[0]; return { world, inv: readInvention(readFileSync(join(runs, run, "invent.raw.md"), "utf8"), world) }; };
const STOPPED = "Stopped after fifteen minutes without an answer.";
/** Another experiment can bring its own runs and its own gate. */
export function regrade(runs = RUNS, check = gate) {
  const rows = [];
  for (const run of existsSync(runs) ? readdirSync(runs).sort() : []) {
    let it, failed; try { it = load(run, runs); failed = check(it.inv, it.world); } catch (e) { failed = [e.message]; }
    if (failed.length) { rows.push({ run, arm: "gate", failed }); continue; }
    for (const f of readdirSync(join(runs, run)).filter((f) => /^(veiled|jumbled|scrambled|source)-\d\.raw\.md$/.test(f)).sort()) {
      const [arm, n] = f.split(".")[0].split("-"), raw = readFileSync(join(runs, run, f), "utf8"), { ok, answered } = gradeAnswer(it.inv, it.world, seedOf(run), arm, raw);
      rows.push({ run, arm, learner: +n, solved: ok.filter(Boolean).length, of: N, answered, stopped: raw.startsWith("Stopped after"), ok: ok.map(Number).join("") });
    }
  }
  return rows;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, run] = process.argv, dir = join(RUNS, run ?? "");
  if (cmd !== "grade" && !/^(given|free)-[a-z]+$/.test(run ?? "")) throw new Error("name the run given-<name> or free-<name>");
  if (cmd === "invent") {
    if (existsSync(dir)) throw new Error("that run exists; a refused one is kept");
    const world = run.split("-")[0], prompt = inventPrompt(world), raw = await ask(prompt, 2 * LIMIT) ?? "Stopped after thirty minutes without an answer."; save(dir, "invent", prompt, raw);
    let failed; try { failed = gate(readInvention(raw, world), world); } catch (e) { failed = [e.message]; }
    console.log(failed.length ? `refused\n${failed.join("\n")}` : "passed the gate");
  } else if (cmd === "learn") {
    const { inv, world } = load(run); if (gate(inv, world).length) throw new Error("this invention did not pass the gate");
    const text = prompts(inv, world, seedOf(run)), all = Object.entries(ARMS).flatMap(([arm, n]) => Array.from({ length: n }, (_, i) => [`${arm}-${i + 1}`, text[arm]])).filter(([f]) => !existsSync(join(dir, `${f}.raw.md`)));
    // One failed call must not lose the others. It is not saved, so running this again asks it again.
    await Promise.all(all.map(async ([f, p]) => { try { save(dir, f, p, await ask(p, LIMIT) ?? STOPPED); } catch (e) { console.log(`${f} failed: ${e.message.slice(0, 200)}`); process.exitCode = 1; } }));
    console.table(regrade().filter((r) => r.run === run));
  } else console.log(process.argv.includes("--json") ? JSON.stringify(regrade(), null, 2) : (console.table(regrade()), ""));
}
