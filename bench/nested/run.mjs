#!/usr/bin/env node
// Programs without words, with conditions, repetition and programs inside programs.
//   node bench/nested/run.mjs invent <world>-<name>   one model call. Worlds: given, free
//   node bench/nested/run.mjs learn <world>-<name> [arm,arm]   ten model calls, or only those arms
//   node bench/nested/run.mjs grade                   no model: grades every saved answer again and prints the table
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ask, execute, same, save, veil, wordless } from "../wordless/run.mjs";
import { rng, shuffle } from "../wordless/world.mjs";
import { apply, asked, held, hidden, shown, train } from "./world.mjs";

const RUNS = join(dirname(fileURLToPath(import.meta.url)), "runs"), ASKED = held.length, SHOWN = train.length;
export const ARMS = { veiled: 4, jumbled: 2, scrambled: 2, source: 2 };
const line = (i, o) => `${JSON.stringify(i)} -> ${JSON.stringify(o)}`;

export function readInvention(raw, world) {
  const source = raw.match(/```(?:js|javascript)\n([\s\S]*?)```/)?.[1], lists = [...raw.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
  if (!source || lists.length !== (world === "free" ? 2 : 1)) throw new Error("the answer does not hold an interpreter and its programs");
  return { source, programs: lists[0], exam: lists[1] ?? [] };
}
const isList = (o) => Array.isArray(o) && o.length <= 40 && o.every((x) => Number.isSafeInteger(x) && Math.abs(x) < 1e9);
/** What each program does to its lists, by the inventor's own interpreter. */
function runAll(source, programs, lists) {
  const out = execute(source, programs.flatMap((p, k) => lists(k).map((i) => [p, i]))); let at = 0;
  return programs.map((_, k) => lists(k).map(() => out[at++]));
}
/** What every shown and asked program must do. In the given world the grader decides. In the free world the inventor's interpreter does. */
export function meanings(inv, world) {
  if (world === "given") return { show: train.map((t, k) => shown(k).map((l) => apply(t, l))), ask: held.map((t, k) => asked(k).map((l) => apply(t, l))), hide: held.map((t, k) => hidden(k).map((l) => apply(t, l))) };
  return { show: runAll(inv.source, inv.programs, shown), ask: runAll(inv.source, inv.exam, asked), hide: runAll(inv.source, inv.exam, hidden) };
}
/** Why an invention is refused. Empty when it is not. */
export function gate(inv, world) {
  const why = [], good = (p) => wordless(p);
  inv.programs.forEach((p, k) => good(p) || why.push(`shown ${k + 1}: a letter, a digit or a space, or empty or too long`));
  if (inv.programs.length !== SHOWN) why.push("wrong number of shown programs");
  if (world === "given") {
    if (why.length) return why;
    const did = runAll(inv.source, inv.programs, hidden);
    train.forEach((t, k) => hidden(k).every((l, i) => same(did[k][i], apply(t, l))) || why.push(`shown ${k + 1}: wrong output on some list`));
    return why;
  }
  if (inv.exam.length !== ASKED) why.push("wrong number of asked programs");
  inv.exam.forEach((p, k) => good(p) || why.push(`asked ${k + 1}: a letter, a digit or a space, or empty or too long`));
  if (why.length) return why;
  const known = new Set(inv.programs.join("")), probe = () => hidden(0), all = [...inv.programs, ...inv.exam], did = runAll(inv.source, all, probe), print = did.map((d) => JSON.stringify(d));
  did.forEach((d, k) => d.every(isList) || why.push(`program ${k + 1}: does not turn every list into a list of whole numbers`));
  inv.exam.forEach((p, k) => {
    if ([...p].some((c) => !known.has(c))) why.push(`asked ${k + 1}: a symbol that no shown program has`);
    if (print.indexOf(print[SHOWN + k]) !== SHOWN + k) why.push(`asked ${k + 1}: does the same as another program`);
    const glyphs = [...p], less = runAll(inv.source, glyphs.map((_, i) => glyphs.filter((_, j) => j !== i).join("")), probe);
    if (glyphs.length < 4 || less.some((d) => JSON.stringify(d) === print[SHOWN + k])) why.push(`asked ${k + 1}: shorter than four symbols, or one of them does nothing`);
  });
  return why;
}

export const seedOf = (name) => [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 100000;
const RULE = "- A program is a string with no letters, no digits and no spaces, in any script. Symbols only.";
const MIND = "- Another mind will learn your notation only from programs and what they do to lists. Nobody will explain it, and it will never see your interpreter. Before it sees them, every symbol is swapped for a random mark, so what a symbol usually means is no help. Only where it appears, and what changes, can teach it.";
const CODE = "First a js block that defines function run(program, list) and returns the new list, plain JavaScript with no imports or exports. It has to run any program your notation allows, parts inside parts included.";
export const inventPrompt = (world) => world === "given"
  ? `Invent a notation for programs that turn one list of whole numbers into another.\n\nRules\n${RULE}\n${MIND}\n- It will then have to write programs for behaviours that are not below but are built from the same kinds of parts. Some choose between two things to do, some repeat something, some join two results, and some put one of these inside another.\n- So one symbol for each behaviour will not do. Make the way parts combine easy to work out from examples alone.\n\nWrite programs for these ${SHOWN} behaviours. Each must hold for every list of whole numbers, the empty list included.\n\n${train.map((t, k) => `(${k + 1})\n${shown(k).map((l) => line(l, apply(t, l))).join("\n")}`).join("\n\n")}\n\nAnswer with two code blocks and nothing else. ${CODE} Then a json block: an array of ${SHOWN} program strings, in order.`
  : `Invent a language for programs that turn one list of whole numbers into another. What there is to say in it is yours to decide: what the parts do, and how parts choose, repeat and hold other parts.\n\nRules\n${RULE}\n${MIND}\n- You write ${SHOWN} programs for it to learn from, and ${ASKED} others it will have to write itself, given only what they do to eight lists.\n- The ${ASKED} must say new things: each does something none of the other programs does, uses only symbols found in the ${SHOWN}, has at least four symbols and none that could be left out. At least half put one choice or repeat inside another, which none of the ${SHOWN} may do.\n- Every program must turn every list of whole numbers, the empty list included, into a list of at most 40 whole numbers below a thousand million.\n- Be ambitious about what can be said, and make it possible to work out from examples alone.\n\nAnswer with three code blocks and nothing else. ${CODE} Then a json block: an array of the ${SHOWN} program strings. Then a json block: an array of the ${ASKED}.`;

/** What a learner sees. The same marks and the same asked behaviours in every arm. */
export function prompts(inv, world, seed) {
  const v = veil(inv, seed), m = meanings(inv, world), r = rng(seed + 7), id = inv.programs.map((_, k) => k), hiddenPrograms = inv.programs.map(v.hide);
  let turn = seed + 1, wrong = shuffle(id, rng(turn)); while (wrong.some((x, k) => x === k)) wrong = shuffle(id, rng(++turn));
  // The same marks in each program, in another order wherever there is one.
  const jumble = (p) => { const g = [...p]; if (new Set(g).size < 2) return p; let q = p; while (q === p) q = shuffle(g, r).join(""); return q; };
  const see = (programs, order) => programs.map((p, k) => `${p}\n${shown(order[k]).map((l, i) => line(l, m.show[order[k]][i])).join("\n")}`).join("\n\n");
  const wanted = m.ask.map((outs, k) => `(${k + 1})\n${asked(k).map((l, i) => line(l, outs[i])).join("\n")}`).join("\n\n");
  const full = (body) => `${body}\n\nNow the other way round. For each numbered block, write one program in the same notation that does this to every list, not only the ones shown. Parts can go inside other parts, further than any program above does.\n\n${wanted}\n\nEnd with one json code block: an array of ${ASKED} strings, in order. Only symbols that appear above in programs. Always give your best guess.`;
  const lead = "Each block is a program in a notation you have never seen, then what it does to some lists.\n\n";
  return {
    veiled: full(lead + see(hiddenPrograms, id)), jumbled: full(lead + see(hiddenPrograms.map(jumble), id)), scrambled: full(lead + see(hiddenPrograms, wrong)),
    source: full(`This JavaScript runs programs in a notation: run(program, list).\n\n\`\`\`js\n${inv.source}\`\`\`\n\nPrograms and what they do:\n\n${see(inv.programs, id)}`),
  };
}
export function gradeAnswer(inv, world, seed, arm, raw) {
  const v = veil(inv, seed), blocks = [...raw.matchAll(/```(?:json)?\n([\s\S]*?)```/g)]; let list = [];
  try { list = JSON.parse(blocks.at(-1)?.[1] ?? raw); } catch { /* floor: an unreadable answer solves nothing */ list = []; }
  if (!Array.isArray(list)) list = [];
  const wrote = Array.from({ length: ASKED }, (_, k) => (typeof list[k] !== "string" ? "" : arm === "source" ? list[k] : v.show(list[k])));
  const did = runAll(inv.source, wrote, hidden), want = meanings(inv, world).hide;
  return { ok: wrote.map((p, k) => wordless(p) && same(did[k], want[k])), answered: wrote.filter(Boolean).length };
}
export function regrade() {
  const rows = [];
  for (const run of existsSync(RUNS) ? readdirSync(RUNS).sort() : []) {
    const dir = join(RUNS, run), world = run.split("-")[0]; let inv, failed;
    try { inv = readInvention(readFileSync(join(dir, "invent.raw.md"), "utf8"), world); failed = gate(inv, world); } catch (e) { failed = [e.message]; }
    if (failed.length) { rows.push({ run, arm: "gate", failed }); continue; }
    for (const f of readdirSync(dir).filter((f) => /^(veiled|jumbled|scrambled|source)-\d\.raw\.md$/.test(f)).sort()) {
      const [arm, n] = f.split(".")[0].split("-"), { ok, answered } = gradeAnswer(inv, world, seedOf(run), arm, readFileSync(join(dir, f), "utf8"));
      rows.push({ run, arm, learner: +n, solved: ok.filter(Boolean).length, of: ASKED, answered, ok: ok.map(Number).join("") });
    }
  }
  return rows;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, run] = process.argv, dir = join(RUNS, run ?? ""), world = run?.split("-")[0], file = join(dir, "invent.raw.md");
  if (cmd !== "grade" && !/^(given|free)-[a-z]+$/.test(run ?? "")) throw new Error("name the run given-<name> or free-<name>");
  if (cmd === "invent") {
    if (existsSync(dir)) throw new Error("that run exists; a refused one is kept");
    const prompt = inventPrompt(world), raw = await ask(prompt); save(dir, "invent", prompt, raw);
    let failed; try { failed = gate(readInvention(raw, world), world); } catch (e) { failed = [e.message]; }
    console.log(failed.length ? `refused\n${failed.join("\n")}` : "passed the gate");
  } else if (cmd === "learn") {
    const inv = readInvention(readFileSync(file, "utf8"), world); if (gate(inv, world).length) throw new Error("this invention did not pass the gate");
    const text = prompts(inv, world, seedOf(run)), only = process.argv[4]?.split(","), all = Object.entries(ARMS).filter(([arm]) => !only || only.includes(arm)).flatMap(([arm, n]) => Array.from({ length: n }, (_, i) => [`${arm}-${i + 1}`, text[arm]])).filter(([f]) => !existsSync(join(dir, `${f}.raw.md`)));
    for (let i = 0; i < all.length; i += 5) await Promise.all(all.slice(i, i + 5).map(async ([f, p]) => save(dir, f, p, await ask(p))));
    console.table(regrade().filter((r) => r.run === run));
  } else console.log(process.argv.includes("--json") ? JSON.stringify(regrade(), null, 2) : (console.table(regrade()), ""));
}
