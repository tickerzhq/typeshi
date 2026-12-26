#!/usr/bin/env node
// One mind invents a notation with no letters or digits. Another sees only programs and what they do, and has to write new ones.
//   node bench/wordless/run.mjs invent <name>     one model call
//   node bench/wordless/run.mjs learn <name>      eight model calls, two per arm
//   node bench/wordless/run.mjs grade             no model: grades every saved answer again and prints the table
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { apply, held, inputs, rng, shuffle, table, train } from "./world.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), RUNS = join(HERE, "runs");
const shown = (k) => inputs(100 + k, 5), asked = (k) => inputs(500 + k, 6), hidden = (k) => [...inputs(900 + k, 24), [], [3], [-4]];
export const wordless = (s) => typeof s === "string" && s.length > 0 && s.length <= 200 && !/[\p{L}\p{N}\s]/u.test(s);

// The interpreter is code a model wrote. Its process gets no files, no other processes and no network, and nothing runs if this machine cannot take the network away.
// Node denies the network under --permission only where --allow-net exists. Older versions need an empty network namespace, which is Linux only.
export function jailed(code, input = "") {
  const node = [process.execPath, "--permission", "-e", code];
  const cmd = process.allowedNodeEnvironmentFlags.has("--allow-net") ? node : process.platform === "linux" ? ["unshare", "--user", "--map-root-user", "--net", ...node] : null;
  if (!cmd) throw new Error("this Node cannot deny the network to a model's code: use a version whose --permission has --allow-net");
  const r = spawnSync(cmd[0], cmd.slice(1), { input, encoding: "utf8", timeout: 60000, env: { PATH: process.env.PATH }, maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(r.stderr || r.error?.message || "the interpreter did not finish");
  return r.stdout;
}
export function execute(source, jobs) {
  const child = `const vm=require("vm");let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{const {source,jobs}=JSON.parse(t);const out=jobs.map(([p,i])=>{try{return JSON.parse(vm.runInNewContext(source+";JSON.stringify(run("+JSON.stringify(p)+","+JSON.stringify(i)+"))",Object.create(null),{timeout:200}))}catch{return null}});process.stdout.write(JSON.stringify(out))})`;
  return complete(JSON.parse(jailed(child, JSON.stringify({ source, jobs }))), jobs.length);
}
export function complete(out, n) {
  if (!Array.isArray(out) || out.length !== n) throw new Error("the interpreter did not answer every job");
  return out;
}
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function solves(source, programs, tasks) {
  const jobs = [], at = [];
  tasks.forEach((t, k) => hidden(k).forEach((i) => { jobs.push([programs[k] ?? "", i]); at.push([k, apply(t, i)]); }));
  const out = execute(source, jobs), ok = tasks.map((_, k) => wordless(programs[k]));
  out.forEach((o, n) => { if (!same(o, at[n][1])) ok[at[n][0]] = false; });
  return ok;
}

/** What a run of the command said, from the lines it printed. A reply can come in more than one turn, when it is cut off and goes on. All of it is kept, in order. */
export function replyOf(out) {
  const lines = out.split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { /* floor: a line cut in half by a stop says nothing */ return []; } }), end = lines.findLast((l) => l?.type === "result"), turns = new Map();
  for (const l of lines) if (l?.type === "assistant" && !l.parent_tool_use_id) for (const b of l.message?.content ?? []) if (b.type === "text") turns.set(l.message.id, (turns.get(l.message.id) ?? "") + b.text);
  const said = [...turns.values()].join(""), failed = !end ? "the command ended without a result" : end.is_error ? `the command failed: ${end.result || JSON.stringify(end.errors ?? end.subtype)}` : !said && !end.result ? "the reply was empty" : null;
  return { text: turns.size > 1 ? said : end?.result || said, said, turns: turns.size, failed };
}
/** Names of models and sessions, and addresses, taken out of what is kept in public. */
export const scrub = (s) => s.replace(/claude-[\w.[\]-]+/g, "(model)").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "(id)").replace(/\b(msg|req|session|toolu)_\w+/g, "(id)").replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "(address)");

// Stopping this script stops the minds it started.
const live = new Set(); let watching = false;
const watch = () => { if (watching) return; watching = true; for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(s, () => { for (const c of live) c.kill("SIGKILL"); process.exit(1); }); };
/** One answer from a fresh mind. With a limit in milliseconds, a mind that goes past it is stopped and the answer is null.
 *  `keep` gets everything the command printed before any of it is read, so no reply can be lost to a mistake in reading it. */
export function ask(prompt, limit = 0, keep = () => {}) {
  const cwd = mkdtempSync(join(tmpdir(), "wordless-"));
  mkdirSync(join(cwd, ".claude/agents"), { recursive: true });
  writeFileSync(join(cwd, ".claude/agents/mind.md"), "---\nname: mind\ndescription: One mind in the wordless experiment. No tools.\ntools: []\n---\nAnswer in exactly the format the message asks for. You have no tools and one try.\n");
  return new Promise((done, fail) => {
    const c = spawn("claude", ["-p", "--agent", "mind", "--strict-mcp-config", "--setting-sources", "project", "--no-session-persistence", "--output-format", "stream-json", "--verbose"], { cwd, stdio: ["pipe", "pipe", "pipe"] });
    watch(); live.add(c); c.on("error", fail); c.stdin.on("error", () => { /* floor: a command that ended early is reported when it closes */ });
    let out = "", err = "", late = false; const clock = limit && setTimeout(() => { late = true; c.kill("SIGKILL"); }, limit); c.stdout.setEncoding("utf8").on("data", (d) => (out += d)); c.stderr.setEncoding("utf8").on("data", (d) => (err += d));
    c.on("close", () => { clearTimeout(clock || undefined); live.delete(c); rmSync(cwd, { recursive: true, force: true }); try { keep(out + (err && `\n${err}`)); } catch (e) { return fail(e); } if (late) return done(null); const r = replyOf(out); if (r.failed) return fail(new Error([r.failed, err].filter(Boolean).join("\n"))); done(r.text); });
    c.stdin.end(prompt);
  });
}
export const save = (dir, name, prompt, raw) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${name}.prompt.md`), prompt); writeFileSync(join(dir, `${name}.raw.md`), raw); };

export function readInvention(raw) {
  const source = raw.match(/```(?:js|javascript)\n([\s\S]*?)```/)?.[1], list = raw.match(/```json\n([\s\S]*?)```/)?.[1];
  if (!source || !list) throw new Error("no interpreter or no programs in the answer");
  return { source, programs: JSON.parse(list) };
}
export function gate({ source, programs }) {
  if (programs.length !== train.length) return ["wrong number of programs"];
  return solves(source, programs, train).flatMap((ok, k) => (ok ? [] : [`behaviour ${k + 1}: ${wordless(programs[k]) ? "wrong output on some input" : "uses a letter, a digit or a space, or is empty or too long"}`]));
}
// Every glyph becomes a braille cell drawn by seed, so nothing a model already knows about + or > can help.
export function veil(inv, seed) {
  const glyphs = [...new Set(inv.programs.join(""))].sort(), cells = shuffle(Array.from({ length: 255 }, (_, i) => String.fromCodePoint(0x2801 + i)), rng(seed));
  const to = new Map(glyphs.map((g, i) => [g, cells[i]])), from = new Map([...to].map(([a, b]) => [b, a]));
  return { hide: (s) => [...s].map((c) => to.get(c)).join(""), show: (s) => [...s].map((c) => from.get(c) ?? "\u0000").join("") };
}
const seen = (programs, order) => programs.map((p, k) => `${p}\n${table(train[order[k]], shown(order[k]))}`).join("\n\n");
const wanted = () => held.map((t, k) => `(${k + 1})\n${table(t, asked(k))}`).join("\n\n");
const learnPrompt = (body) => `${body}\n\nNow the other way round. For each numbered block, write one program in the same notation that does this to every list, not only the ones shown.\n\n${wanted()}\n\nAnswer with one json code block: an array of ${held.length} strings, in order. Only symbols that appear above in programs. Use null where you cannot.`;
export function prompts(inv, seed) {
  const v = veil(inv, seed), id = train.map((_, k) => k);
  let wrong = shuffle(id, rng(seed + 1)); while (wrong.some((x, k) => x === k)) wrong = shuffle(id, rng(++seed + 1000));
  const lead = "Each block is a program in a notation you have never seen, then what it does to some lists.\n\n", hiddenPrograms = inv.programs.map(v.hide);
  return {
    seen: learnPrompt(lead + seen(inv.programs, id)),
    veiled: learnPrompt(lead + seen(hiddenPrograms, id)),
    scrambled: learnPrompt(lead + seen(hiddenPrograms, wrong)),
    source: learnPrompt(`This JavaScript runs programs in a notation: run(program, list).\n\n\`\`\`js\n${inv.source}\`\`\`\n\nPrograms and what they do:\n\n${seen(inv.programs, id)}`),
  };
}
export function gradeAnswer(inv, seed, arm, raw) {
  const v = veil(inv, seed); let list = [];
  try { list = JSON.parse(raw.match(/```(?:json)?\n([\s\S]*?)```/)?.[1] ?? raw); } catch { /* floor: an unreadable answer solves nothing */ list = []; }
  if (!Array.isArray(list)) list = [];
  const programs = held.map((_, k) => (typeof list[k] !== "string" ? "" : arm === "veiled" || arm === "scrambled" ? v.show(list[k]) : list[k]));
  return solves(inv.source, programs, held);
}
const seedOf = (name) => [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 100000;
export function regrade() {
  const rows = [];
  for (const name of existsSync(RUNS) ? readdirSync(RUNS).sort() : []) {
    const dir = join(RUNS, name), inv = readInvention(readFileSync(join(dir, "invent.raw.md"), "utf8")), failed = gate(inv);
    if (failed.length) { rows.push({ name, arm: "gate", failed }); continue; }
    for (const f of readdirSync(dir).filter((f) => /^(seen|veiled|scrambled|source)-\d\.raw\.md$/.test(f)).sort()) {
      const [arm, n] = f.split(".")[0].split("-"), ok = gradeAnswer(inv, seedOf(name), arm, readFileSync(join(dir, f), "utf8"));
      rows.push({ name, arm, learner: +n, solved: ok.filter(Boolean).length, of: held.length, ok: ok.map(Number).join("") });
    }
  }
  return rows;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, name] = process.argv, dir = join(RUNS, name ?? "");
  if (cmd !== "grade" && !/^[a-z]+$/.test(name ?? "")) throw new Error("give the run a name in small letters");
  if (cmd === "invent") {
    if (existsSync(dir)) throw new Error("that run exists; a failed one is kept");
    const prompt = `Invent a notation for programs that turn one list of whole numbers into another.\n\nRules\n- A program is a string with no letters, no digits and no spaces, in any script. Symbols only.\n- Another mind will learn your notation from programs and what they do to lists. Nobody will explain it, and it will never see your interpreter. It will then have to write programs for behaviours that are not below but are built from the same kinds of parts, some of them longer.\n- So make it easy to work out from examples alone.\n\nWrite programs for these ${train.length} behaviours. Each must hold for every list of whole numbers, the empty list included.\n\n${train.map((t, k) => `(${k + 1})\n${table(t, shown(k))}`).join("\n\n")}\n\nAnswer with two code blocks and nothing else. First a js block that defines function run(program, list) and returns the new list, plain JavaScript with no imports or exports. Then a json block: an array of ${train.length} program strings, in order.`;
    const raw = await ask(prompt); save(dir, "invent", prompt, raw);
    const failed = gate(readInvention(raw)); console.log(failed.length ? `refused\n${failed.join("\n")}` : "passed the gate");
  } else if (cmd === "learn") {
    const inv = readInvention(readFileSync(join(dir, "invent.raw.md"), "utf8")); if (gate(inv).length) throw new Error("this invention did not pass the gate");
    const all = Object.entries(prompts(inv, seedOf(name))).flatMap(([arm, p]) => [1, 2].map((n) => [`${arm}-${n}`, p])).filter(([f]) => !existsSync(join(dir, `${f}.raw.md`)));
    for (let i = 0; i < all.length; i += 4) await Promise.all(all.slice(i, i + 4).map(async ([f, p]) => save(dir, f, p, await ask(p))));
  }
  if (cmd !== "invent") console.table(regrade());
}
