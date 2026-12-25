#!/usr/bin/env node
// The loop (loop.json): models change the language, fresh learners try it, what works is kept, and the loop learns which changes work. No human in it.
//   node bench/loop/loop.mjs run <folder>     evolve on practice tasks, then ask the exam
//   node bench/loop/loop.mjs grade <folder>   grade the exam in the box, write results.json
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { join } from "node:path";
import { FRESH, HERE, SETS, SYSTEM, asker, base, explain, gate, grade, prompt, sha, signFlip, taskOf, tokens } from "./kit.mjs";

export const L = JSON.parse(readFileSync(join(HERE, "loop.json"), "utf8"));
const PRACTICE = [...SETS.pilot, ...SETS.held].map((t) => t.id), LESSONS = SETS.lessons.map((t) => t.id), F = "```";
const PROPOSER = "You design a programming language that only AI models write and read. You answer in exactly the format asked for.";

// What a proposal may be. The loop learns from results which of these to ask for.
export const KINDS = {
  teach: "Change ONLY the primer. Find what the learners misunderstood or did not know, and teach that. Cut what does not earn its place. Do not touch the interpreter.",
  forgive: "Make the interpreter accept what learners wrote by habit and got an error for, with the meaning they plainly intended, so that those programs simply work. Then tell the primer, if a learner needs to know.",
  add: "Add one general construct or built-in that removes a whole class of the mistakes below, and teach it in the primer with one short example.",
  invent: "Rethink how a program in this language is organised, so that the hard part of such tasks (state, order of rules, edge cases) becomes easy to get right in one pass. Be bold, but keep it small enough to be correct.",
  cross: "Bring the best idea of the second version, shown below, into this one.",
  simplify: "Remove or merge what confuses learners. A smaller language that is taught fully can beat a bigger one that is taught thinly.",
};

/** Applies a proposal's edits to a version. Throws what the proposer must hear. */
export function edit(v, raw) {
  const out = { source: v.source, primer: v.primer, lessons: { ...v.lessons } }; let n = 0;
  const parts = raw.replace(/\r/g, "").split(/^=== *(primer|interpreter|program +\w+)[^\n]*$/m);
  for (let i = 1; i < parts.length; i += 2) {
    const where = parts[i], body = parts[i + 1];
    if (where.startsWith("program")) {
      const id = where.split(/ +/)[1], p = body.match(/^```[^\n]*\n([\s\S]*?)\n```/m)?.[1];
      if (!LESSONS.includes(id) || !p) throw new Error(`"=== program ${id}" must name one of ${LESSONS.join(", ")} and hold one fenced block`);
      out.lessons[id] = p; n++; continue;
    }
    const k = where === "primer" ? "primer" : "source";
    for (const [, a, b] of body.matchAll(/^<{5,} *SEARCH *\n([\s\S]*?)^={5,} *\n([\s\S]*?)^>{5,} *REPLACE/gm)) {
      const from = a.replace(/\n$/, ""), to = b.replace(/\n$/, ""), text = out[k]; n++;
      if (!from.trim()) { if (k === "source") throw new Error("an empty SEARCH is only for adding to the end of the primer"); out[k] = `${text}\n${to}`; continue; }
      const hits = text.split(from).length - 1;
      if (hits === 1) { out[k] = text.replace(from, () => to); continue; }
      if (hits > 1) throw new Error(`this SEARCH is in the ${where} ${hits} times, so it must hold more lines:\n${from.slice(0, 300)}`);
      // The same lines with other spacing are taken as meant.
      const lines = text.split("\n"), want = from.split("\n").map((l) => l.trim()), at = lines.flatMap((_, j) => (want.every((w, m) => lines[j + m]?.trim() === w) ? [j] : []));
      if (at.length !== 1) throw new Error(`this SEARCH is not in the ${where}, copy the lines exactly:\n${from.slice(0, 300)}`);
      lines.splice(at[0], want.length, to); out[k] = lines.join("\n");
    }
  }
  if (!n) throw new Error("there is no edit in the format asked for");
  if (out.source === v.source && out.primer === v.primer && LESSONS.every((l) => out.lessons[l] === v.lessons[l])) throw new Error("the edits change nothing");
  return out;
}
const field = (raw, k) => (raw.match(new RegExp(`^\\**${k}\\**: *\\**([^\\n]+)`, "m"))?.[1] ?? "").trim().slice(0, 400);

/** One draw from Beta(wins + 1, losses + 1). */
const draw = (w, l) => Array.from({ length: w + l + 1 }, Math.random).sort((a, b) => a - b)[w];
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const rate = (v) => v.solved / v.asked, err = (v) => Math.sqrt(((v.solved + 1) * (v.asked - v.solved + 1)) / (v.asked + 2) ** 2 / (v.asked + 3));
const guess = (v) => rate(v) + gauss() * err(v), pct = (x) => `${(100 * x).toFixed(1)}%`;
const top = (xs, f, n = 1) => xs.map((x) => [f(x), x]).sort((a, b) => b[0] - a[0]).slice(0, n).map((x) => x[1]);

async function evolve(dir) {
  mkdirSync(dir, { recursive: true });
  const ask = asker(L.cap_usd), t0 = Date.now(), say = (s) => { const l = `[${((Date.now() - t0) / 60000).toFixed(0)}m ${ask.spent().toFixed(2)}$] ${s}`; console.log(l); appendFileSync(join(dir, "log.txt"), l + "\n"); };
  const archive = [], refused = [], answers = new Map(); // version name: graded practice answers
  const wins = { kind: Object.fromEntries(Object.keys(KINDS).map((k) => [k, [0, 0]])), proposer: Object.fromEntries(L.proposers.map((p) => [p.name, [0, 0]])) };
  let playbook = "", history = [];
  const save = () => writeFileSync(join(dir, "archive.json"), JSON.stringify({ protocol: L.protocol, rules: sha(JSON.stringify(L)), minutes: Math.round((Date.now() - t0) / 60000), usd: +ask.spent().toFixed(4), playbook, history, wins, archive, refused }, null, 1) + "\n");
  const learn = async (v, n) => {
    const from = v.learners, jobs = Array.from({ length: n }, (_, i) => from + i + 1).flatMap((learner) => PRACTICE.map((task) => ({ learner, task }))); v.learners += n;
    const got = (await Promise.all(jobs.map((j) => ask(L.learner, SYSTEM, prompt(v, j.task), L.sampling).then((r) => ({ ...j, text: r.text, finish: r.finish }), () => null)))).filter(Boolean);
    if (!got.length) throw new Error("no learner answered");
    (await grade(v, got)).forEach((r, i) => { const a = Object.assign(got[i], { solved: r.solved, why: r.why ?? null }); v.asked++; v.solved += r.solved; v.perTask[a.task] = (v.perTask[a.task] ?? 0) + r.solved; appendFileSync(join(dir, "practice.jsonl"), JSON.stringify({ version: v.name, ...a }) + "\n"); });
    answers.set(v.name, [...(answers.get(v.name) ?? []), ...got]);
  };
  const add = (v) => (archive.push(Object.assign(v, { learners: 0, asked: 0, solved: 0, perTask: {} })), v);

  /** Where learners of a version went wrong: the errors counted, and three failures with the input that broke them. */
  async function failures(v) {
    const bad = answers.get(v.name).filter((a) => !a.solved), count = {};
    for (const a of bad) { const w = a.why.replace(/^\d+ of \d+ inputs wrong, first (stopped: )?/, "").replace(/\d+/g, "N"); count[w] = (count[w] ?? 0) + 1; }
    const near = (a) => { const m = a.why.match(/^(\d+) of (\d+)/); return (m ? m[1] / m[2] : 1) + Math.random() * 0.6; }; // closest to right, with some luck
    const pick = []; for (const a of [...bad].filter((a) => a.finish !== "length" && /inputs wrong/.test(a.why)).sort((x, y) => near(x) - near(y))) if (pick.length < 3 && !pick.some((p) => p.task === a.task)) pick.push(a);
    const shown = await Promise.all(pick.map(async (a) => { const e = v.source && (await explain(v, a)); return `## A failure (${a.why})\nThe task: ${taskOf(a.task).text}\nWhat the learner wrote:\n${a.text.slice(0, 3500)}\n${e ? `First input it got wrong: ${JSON.stringify(e.input).slice(0, 500)}\nRight answer: ${JSON.stringify(e.right).slice(0, 400)}\nIt gave: ${JSON.stringify(e.gave)?.slice(0, 400)}` : ""}`; }));
    return `Learners solved ${v.solved} of ${v.asked}. What stopped the others, counted:\n${Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([w, n]) => `- ${n} times: ${w}`).join("\n")}\n\n${shown.join("\n\n")}`;
  }
  const record = () => history.slice(-14).map((h) => `- ${h.kind}, "${h.change}": ${h.result}`).join("\n");
  const request = async (v, kind, other) => `# The goal

Make this language one in which a small model solves MORE PROBLEMS CORRECTLY. The model has never seen it. It reads the primer (at most 2500 tokens, now ${tokens(v.primer)}) and three worked programs, then writes one program for one task, once, with nothing to run. A program counts only if it is right on about 65 hidden inputs. The tasks are general: state across steps, parsing, ordering, dates, search, simulation, many rules. The language need not look like any other. The final exam uses tasks nobody shows you, so never build in the solution to a task below.

# What to do now

${KINDS[kind]}
${playbook ? `\n# What this loop has learned so far\n\n${playbook}\n` : ""}${history.length ? `\n# Changes tried lately and how they did\n\n${record()}\n` : ""}
# The interpreter

JavaScript, \`run(program, input)\` returns the answer or throws. It runs bare: no imports, no eval, no Function. Every program must end: keep the step limit. Learners never see this.
${F}js
${v.source.trim()}
${F}

# The primer

${F}${F}
${v.primer}
${F}${F}

# The three worked programs shown after the primer

${LESSONS.map((l) => `## ${l}\n${taskOf(l).text}\n${F}\n${v.lessons[l].trim()}\n${F}`).join("\n\n")}

# How its learners did

${await failures(v)}
${other ? `\n# The second version, "${other.name}": ${other.change ?? "a starting version"} (${other.solved} of ${other.asked} solved)\n\nIts primer:\n${F}${F}\n${other.primer}\n${F}${F}\n` : ""}
# Your answer

Exactly this. SEARCH holds lines copied exactly from the text above, enough of them to be found once. Use as many edits as you need, small ones. Leave out a part you do not change. An empty SEARCH in the primer adds to its end. If a worked program must change, give it whole.

NAME: two or three words
CHANGE: one sentence, what changes
LEARNED: one sentence, what these failures teach about designing for a model
=== interpreter
<<<<<<< SEARCH
lines as they are
=======
lines as they should be
>>>>>>> REPLACE
=== primer
<<<<<<< SEARCH
lines as they are
=======
lines as they should be
>>>>>>> REPLACE
=== program podium
${F}
the whole program, only if it must change
${F}
`;
  /** One proposal, with up to three repairs. The proposer is told what broke, and what old programs do on its interpreter. */
  async function propose(round, n) {
    const parent = top(archive, guess)[0], kind = top(Object.keys(KINDS).filter((k) => k !== "cross" || archive.length > 2), (k) => draw(...wins.kind[k]))[0], who = top(L.proposers, (p) => draw(...wins.proposer[p.name]))[0];
    const other = kind === "cross" ? top(archive.filter((v) => v !== parent), guess)[0] : null, first = await request(parent, kind, other), name = `r${round}${"abcdefgh"[n]}`;
    let raw = "", why = "", kept = null;
    for (let turn = 0; turn < 4; turn++) {
      const text = turn === 0 ? first : `${first}\n# Your last answer\n\n${raw}\n\n# What happened\n\n${why}\n\nGive the whole answer again, mended, in the same format, as edits to the ORIGINAL interpreter and primer above.\n`;
      let r; try { r = await ask(who, PROPOSER, text, { temperature: turn ? 0.7 : 1, top_p: 0.95, max_tokens: who.max_tokens }); } catch (e) { why = e.message; break; }
      raw = r.text; appendFileSync(join(dir, "proposals.jsonl"), JSON.stringify({ name, turn, parent: parent.name, kind, proposer: who.name, finish: r.finish, text: raw }) + "\n");
      let child; try { child = edit(parent, raw); } catch (e) { why = `The edits could not be applied: ${e.message}`; continue; }
      if (kind === "teach" && child.source !== parent.source) { why = "You were asked to change only the primer."; continue; }
      const bad = await gate(child); if (bad.length) { why = `The gate refused it:\n${bad.map((x) => `- ${x}`).join("\n")}`; continue; }
      const h = sha(JSON.stringify([child.source, child.primer, child.lessons])); if (archive.some((v) => v.hash === h)) { why = "This version exists already."; continue; }
      let replay = null;
      if (child.source !== parent.source) { // free of any model: the parent's old programs on the new interpreter
        const old = answers.get(parent.name).slice(-160), now = await grade(child, old), fixed = now.filter((g, i) => g.solved && !old[i].solved).length, broke = now.filter((g, i) => !g.solved && old[i].solved).length;
        replay = { fixed, broke, of: old.length };
      }
      const next = { name, title: field(raw, "NAME"), change: field(raw, "CHANGE"), learned: field(raw, "LEARNED"), kind, proposer: who.name, parent: parent.name, other: other?.name ?? null, round, turns: turn + 1, replay, hash: h, ...child };
      if (!kept || (replay && kept.replay && replay.fixed - replay.broke >= kept.replay.fixed - kept.replay.broke)) kept = next;
      if (!replay || replay.broke <= replay.fixed || turn > 1) break;
      why = `It passed the gate. But of ${replay.of} programs that learners wrote before, your interpreter makes ${replay.broke} right ones wrong and only ${replay.fixed} wrong ones right. Mend it so that old right programs stay right, unless your change needs that.`;
    }
    if (kept) return kept;
    refused.push({ name, parent: parent.name, kind, proposer: who.name, why: why.slice(0, 600) }); wins.kind[kind][1]++; wins.proposer[who.name][1]++;
    history.push({ kind, change: field(raw, "CHANGE") || "no usable answer", result: `refused. ${why.split("\n").slice(0, 2).join(" ").slice(0, 200)}` }); return null;
  }

  for (const s of L.seeds) { const v = base(s); add({ name: s, title: s, parent: null, ...v, hash: sha(JSON.stringify([v.source, v.primer, v.lessons])) }); }
  await Promise.all(archive.map((v) => learn(v, L.first_learners)));
  say(archive.map((v) => `${v.name} ${v.solved}/${v.asked}`).join(", ")); save();
  for (let round = 1; round <= L.rounds && ask.spent() < L.evolve_usd && Date.now() - t0 < L.evolve_minutes * 60000; round++) {
    const made = (await Promise.all(Array.from({ length: L.proposals }, (_, n) => propose(round, n)))).filter(Boolean);
    // Primer changes have no replay and count as even. The rest are ordered by what they do to old programs.
    const children = top(made, (c) => (c.replay ? c.replay.fixed - c.replay.broke : 0) + Math.random() * 0.5, L.children).map(add);
    await Promise.all(children.map((c) => learn(c, L.screen_learners)));
    await Promise.all(top(archive, guess, L.bandit_picks).map((v) => learn(v, L.bandit_learners)));
    for (const c of children) {
      const p = archive.find((v) => v.name === c.parent), won = rate(c) > rate(p) ? 0 : 1; wins.kind[c.kind][won]++; wins.proposer[c.proposer][won]++;
      history.push({ kind: c.kind, change: c.change, learned: c.learned, result: `${pct(rate(c))} of ${c.asked} solved, its parent ${pct(rate(p))} of ${p.asked}` });
      say(`${c.name} from ${c.parent}, ${c.kind}: "${c.title}" ${c.solved}/${c.asked} (${pct(rate(c))}, parent ${pct(rate(p))})${c.replay ? `, replay +${c.replay.fixed} -${c.replay.broke}` : ""}`);
    }
    if (round % L.playbook_every === 0) try {
      const r = await ask(L.proposers[0], "You turn a record of experiments into short, true advice.", `A loop redesigns a small programming language so that a small model that learns it from a primer writes more correct programs. Here is every change it tried and the result. A score rests on 80 or more programs, so differences under about 6 points can be luck.\n\nThe playbook so far:\n${playbook || "(empty)"}\n\nThe record:\n${history.map((h) => `- ${h.kind}, "${h.change}": ${h.result}${h.learned ? ` (its author learned: ${h.learned})` : ""}`).join("\n")}\n\nThe best now: ${top(archive, (v) => rate(v) - err(v), 3).map((v) => `${v.name} ${pct(rate(v))} of ${v.asked}`).join(", ")}\n\nRewrite the playbook for the models that propose the next changes: at most 12 short lines, only what the record supports, what works, what fails, what to try next. Write only the playbook.`, { temperature: 0.7, top_p: 0.95, max_tokens: 8000 });
      if (r.text.trim()) playbook = r.text.trim().slice(0, 3000);
    } catch (e) { say(`no new playbook: ${e.message}`); }
    const b = top(archive, (v) => rate(v) - err(v))[0]; say(`round ${round}: ${children.length} of ${L.proposals} passed, best ${b.name} "${b.title}" ${pct(rate(b))} of ${b.asked}, ${archive.length} versions`); save();
  }
  // The leaders are measured again before one is chosen, so that luck is not what is chosen.
  const last = top(archive, (v) => rate(v) - err(v), 3); await Promise.all(last.map((v) => learn(v, L.final_learners)));
  const best = top(archive.filter((v) => v.asked >= L.final_learners * PRACTICE.length), rate)[0]; say(`chosen: ${best.name} "${best.title}" ${pct(rate(best))} of ${best.asked}`);
  save(); writeFileSync(join(dir, "best.json"), JSON.stringify({ name: best.name, title: best.title, source: best.source, primer: best.primer, lessons: best.lessons }, null, 1) + "\n");
  // The exam. Nothing is graded or looked at here.
  const arms = { best, v0: base("v0"), g1b: base("g1b"), ts: base("ts") }, X = L.exam; let lost = 0;
  const cells = Array.from({ length: X.learners }, (_, i) => i + 1).flatMap((learner) => FRESH.flatMap((t) => X.models.flatMap((m) => X.arms.map((arm) => ({ model: m.name, arm, task: t.id, learner })))));
  await Promise.all(cells.map((c) => ask(X.models.find((m) => m.name === c.model), SYSTEM, prompt(arms[c.arm], c.task), L.sampling).then((r) => appendFileSync(join(dir, "exam.jsonl"), JSON.stringify({ ...c, finish: r.finish, tokens_in: r.tokens_in, tokens_out: r.tokens_out, text: r.text }) + "\n"), (e) => { if (!lost++) say(`lost: ${e.message}`); })));
  say(`exam: ${cells.length - lost} answers, ${lost} lost`); ask.end(); save();
  for (const f of ["practice", "proposals", "exam"]) writeFileSync(join(dir, `${f}.jsonl.gz`), gzipSync(readFileSync(join(dir, `${f}.jsonl`))));
}
async function score(dir) {
  const best = JSON.parse(readFileSync(join(dir, "best.json"), "utf8")), arms = { best, v0: base("v0"), g1b: base("g1b"), ts: base("ts") }, ids = FRESH.map((t) => t.id), X = L.exam, out = { protocol: L.protocol, rules: sha(JSON.stringify(L)), best: best.name, title: best.title, models: {} };
  const rows = gunzipSync(readFileSync(join(dir, "exam.jsonl.gz"))).toString().trim().split("\n").map((l) => JSON.parse(l));
  for (const m of X.models) {
    const mine = rows.filter((r) => r.model === m.name), learners = Array.from({ length: X.learners }, (_, i) => i + 1).filter((n) => mine.filter((r) => r.learner === n).length === ids.length * X.arms.length), per = {}, cells = {};
    for (const a of X.arms) { const xs = mine.filter((r) => r.arm === a && learners.includes(r.learner)), g = await grade(arms[a], xs); per[a] = ids.map((id) => g.filter((r, i) => xs[i].task === id && r.solved).length); cells[a] = { solved: per[a].reduce((x, y) => x + y, 0), of: xs.length, cutOff: g.filter((r) => r.why === "cut off").length, perTask: Object.fromEntries(ids.map((id, i) => [id, per[a][i]])) }; console.log(m.name.padEnd(16), a.padEnd(5), `${cells[a].solved}/${xs.length}`, pct(cells[a].solved / xs.length)); }
    const tests = ["v0", "g1b", "ts"].map((b) => { const d = per.best.map((v, i) => v - per[b][i]); return { what: `best against ${b}`, points: +((100 * d.reduce((x, y) => x + y, 0)) / (learners.length * ids.length)).toFixed(1), tasksUp: d.filter((v) => v > 0).length, tasksDown: d.filter((v) => v < 0).length, p: +signFlip(d).toFixed(4) }; });
    for (const t of tests) console.log(`  ${t.what}: ${t.points} points, ${t.tasksUp} tasks up, ${t.tasksDown} down, p = ${t.p}`);
    out.models[m.name] = { learners: learners.length, of: X.learners, cells, tests };
  }
  const [a, b] = out.models[L.learner.name].tests; out.works = a.points > 0 && a.p < 0.05 && b.points > 0 && b.p < 0.05 && out.models[L.learner.name].learners === X.learners;
  console.log(out.works ? "The loop made the language better." : "Not shown that the loop made the language better."); writeFileSync(join(dir, "results.json"), JSON.stringify(out, null, 1) + "\n");
}
if (process.argv[1] === new URL(import.meta.url).pathname) { const [cmd, dir] = process.argv.slice(2); await (cmd === "run" ? evolve(dir) : score(dir)); }
