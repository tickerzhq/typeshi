#!/usr/bin/env node
// The two languages of bench/unknown again, with six more programs shown: either six that put one form inside another, or the same six inner forms by themselves.
//   node bench/depth/run.mjs learn given-<jun|lou>   nine model calls, each stopped after thirty minutes
//   node bench/depth/run.mjs grade [--json]          no model: grades every saved answer again and prints the table and the reading
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ask, save, veil } from "../wordless/run.mjs";
import { rng, shuffle } from "../wordless/world.mjs";
import { prompts as firstPrompts, seedOf } from "../nested/run.mjs";
import { apply, held, NESTED, shown, train } from "../nested/world.mjs";
import { gradeAnswer, load as loadRun } from "../unfenced/run.mjs";
import { regrade as unknownRows, RUNS as INVENTED } from "../unknown/run.mjs";

export const RUNS = join(dirname(fileURLToPath(import.meta.url)), "runs"), LANGUAGES = ["given-jun", "given-lou"];
const MINUTES = 30, LIMIT = MINUTES * 60 * 1000, N = held.length;
export const ARMS = { nested: 4, flat: 4, scrambled: 1 };
export const load = (run) => loadRun(run, INVENTED);

// What the six extra programs do. Each flat one is the inner form of the nested one in the same place.
// The pairs here (a join in a choice, a join in a join, a choice in a loop) are pairs that no question uses.
export const EXTRA = {
  nested: [
    [["pick", "pos", [["both", ["dbl"], ["sq"]]], ["inc"]]], [["pick", "big", ["neg"], [["both", ["inc"], ["dbl"]]]]],
    [["both", ["inc", ["both", ["rev"], ["tail"]]], ["sort"]]], [["both", ["rev"], ["dbl", ["both", ["sort"], [["keep", "pos"]]]]]],
    [["until", "big", [["pick", "pos", ["dbl"], ["inc"]]]]], [["until", "even", [["pick", "pos", ["inc"], ["neg"]]]]],
  ],
  flat: [
    [["both", ["dbl"], ["sq"]]], [["both", ["inc"], ["dbl"]]], [["both", ["rev"], ["tail"]]], [["both", ["sort"], [["keep", "pos"]]]],
    [["pick", "pos", ["dbl"], ["inc"]]], [["pick", "pos", ["inc"], ["neg"]]],
  ],
};
// The same six, written by hand from each inventor's own rules. bench/test/depth.test.mjs runs them on the inventor's interpreter.
export const WRITTEN = {
  "given-jun": { nested: ["$.=..*.:^:+", "#.-:=:.+::*", "=.+..~.:!:/", "=.~:*:./::$", "#.$..*.:+", "%.$..+.:-"], flat: ["=.*:^", "=.+:*", "=.~:!", "=./:$", "$.*:+", "$.+:-"] },
  "given-lou": { nested: ["?...$..&.*=+..", "?...#..~&..+*", "&...+..&.%-^..", "&...%..*..&.^$", "@...#?..$.*+.", "@...:?..$.+~."], flat: ["&.*=", "&.+*", "&.%-", "&.^$", "?..$.*+.", "?..$.+~."] },
};

/** The first learners' prompt with six blocks more after the 26. Nothing else in it changes. The control sees the nested programs, each beside another program's results. */
export function prompts(run) {
  const { inv, world } = load(run), seed = seedOf(run), v = veil(inv, seed), first = firstPrompts(inv, world, seed).veiled, cut = first.indexOf("\n\nNow the other way round."), lead = first.slice(0, first.indexOf("\n\n") + 2);
  const block = (p, t, k) => `${v.hide(p)}\n${shown(k).map((l) => `${JSON.stringify(l)} -> ${JSON.stringify(apply(t, l))}`).join("\n")}`;
  const more = (arm) => `${first.slice(0, cut)}\n\n${EXTRA[arm].map((t, i) => block(WRITTEN[run][arm][i], t, train.length + i)).join("\n\n")}${first.slice(cut)}`;
  const all = [...train, ...EXTRA.nested], said = [...inv.programs, ...WRITTEN[run].nested], id = all.map((_, k) => k);
  let turn = seed + 1, wrong = shuffle(id, rng(turn)); while (wrong.some((x, k) => x === k)) wrong = shuffle(id, rng(++turn));
  return { nested: more("nested"), flat: more("flat"), scrambled: `${lead}${said.map((p, k) => block(p, all[wrong[k]], wrong[k])).join("\n\n")}${first.slice(cut)}` };
}

export function regrade(runs = RUNS) {
  const rows = [];
  for (const run of LANGUAGES) for (const f of existsSync(join(runs, run)) ? readdirSync(join(runs, run)).filter((f) => /^(nested|flat|scrambled)-\d\.raw\.md$/.test(f)).sort() : []) {
    const { inv, world } = load(run), [arm, n] = f.split(".")[0].split("-"), raw = readFileSync(join(runs, run, f), "utf8"), { ok, answered } = gradeAnswer(inv, world, seedOf(run), arm, raw);
    rows.push({ run, arm, learner: +n, solved: ok.filter(Boolean).length, of: N, answered, stopped: raw.startsWith("Stopped after"), ok: ok.map(Number).join("") });
  }
  return rows;
}
/** The veiled learners of bench/unknown, graded again. They ran earlier, so they are something to set beside the arms and not an arm. */
export const before = () => unknownRows().filter((r) => r.arm === "veiled");
export const right = (rows, questions = held.map((_, k) => k + 1)) => rows.reduce((n, r) => n + questions.filter((q) => r.ok[q - 1] === "1").length, 0);
export const COMBINED = held.map((_, k) => k + 1).filter((q) => q > NESTED), DEEP = [11, 13, 14, 15];

export const BAR = 32, GAP = 8, CHANCE = 0.05;
/** How often a gap at least this large comes up if the names nested and flat are dealt again among the learners of each language, over every way to deal them. */
export function chance(rows) {
  const fours = (xs) => xs.flatMap((_, a) => xs.flatMap((_, b) => xs.flatMap((_, c) => xs.flatMap((_, d) => (a < b && b < c && c < d ? [xs[a] + xs[b] + xs[c] + xs[d]] : [])))));
  const sums = LANGUAGES.map((run) => { const xs = ["nested", "flat"].flatMap((arm) => rows.filter((r) => r.run === run && r.arm === arm).map((r) => right([r], COMBINED))); if (xs.length !== 8) throw new Error(`${run} does not have eight learners`); return { deals: fours(xs), got: xs.slice(0, 4).reduce((a, b) => a + b, 0) }; });
  const got = sums[0].got + sums[1].got, all = sums[0].deals.flatMap((a) => sums[1].deals.map((b) => a + b)); return all.filter((x) => x >= got).length / all.length;
}
/** The reading, fixed before the first model call. */
export function reading(rows) {
  const of = (arm) => rows.filter((r) => r.arm === arm), nested = right(of("nested"), COMBINED), flat = right(of("flat"), COMBINED), control = right(of("scrambled")), p = chance(rows), more = nested - flat >= GAP && p <= CHANCE;
  const says = control > 3 ? "the control failed, so nothing is read" : nested >= BAR ? (more ? "shown too little" : flat >= BAR ? "the number of examples" : "over the bar, but not clearly because of depth")
    : flat >= BAR ? "flat passed and nested did not, which nothing here explains" : more ? "depth helps, and six programs are not enough" : "the unfamiliar grammar is the likelier limit";
  return { nested, flat, control, chance: p, clearly: more, says };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, run] = process.argv, dir = join(RUNS, run ?? "");
  if (cmd === "learn") {
    if (!LANGUAGES.includes(run)) throw new Error(`name one of ${LANGUAGES.join(", ")}`);
    const text = prompts(run), all = Object.entries(ARMS).flatMap(([arm, n]) => Array.from({ length: n }, (_, i) => [`${arm}-${i + 1}`, text[arm]])).filter(([f]) => !existsSync(join(dir, `${f}.raw.md`)));
    await Promise.all(all.map(async ([f, p]) => {
      const keep = (raw) => { save(dir, f, p, raw); console.log(`${f} saved`); };
      try { keep(await ask(p, LIMIT) ?? `Stopped after ${MINUTES} minutes without an answer.`); } catch (e) {
        if (/output token maximum/.test(e.message)) return keep("Stopped after the longest answer allowed, without finishing it.");
        // A call that failed gave no answer. What went wrong is kept, without names of models or sessions, and running this again asks it again.
        const failed = existsSync(dir) ? readdirSync(dir).filter((x) => x.startsWith(`${f}.failed-`)).length : 0, why = e.message.slice(0, 600).replace(/claude-[\w.[\]-]+/g, "(model)").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "(id)");
        mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${f}.failed-${failed + 1}.txt`), `${why}\n`); console.log(`${f} failed: ${why.slice(0, 300)}`); process.exitCode = 1;
      }
    }));
    console.table(regrade().filter((r) => r.run === run));
  } else if (cmd === "grade") {
    const rows = regrade(); if (process.argv.includes("--json")) console.log(JSON.stringify(rows, null, 2)); else { console.table(rows); if (rows.length === 18) console.log(reading(rows)); }
  } else throw new Error("learn or grade");
}
