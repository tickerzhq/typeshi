// Preregistered pilot for the typeshi code view. No model credentials or network calls.
//
// Every grammar here is real typeshi. The search draws only keywords and layout the compiler accepts
// (CODE_CHOICES), and a candidate passes the gate only if it reads every training program back to the same
// tree AND the compiler agrees with it: each sound program passes `typeshi check`, and each broken one is
// refused with the code for what it breaks. The compiler is the wasm build the site ships.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { encode } from "gpt-tokenizer/encoding/o200k_base";
import { BASE, CORPUS, NEGATIVES, SPEC_TREE, intent, parseAny, renderAny, renderCode, roundTrips, same } from "../../../bench/evolve/tree.mjs";
import { lossless, mutate, specOf } from "../../../bench/evolve/evolve.mjs";
import { checkerAgrees } from "../../../bench/evolve/check.mjs";
import { pairReport } from "../../../bench/evolve/pair.mjs";
import { wasmCheck } from "../compiler.mjs";
import { fn, frame, program, unit } from "./tasks.mjs";

const file = (name) => new URL(name, import.meta.url);
const count = (s) => encode(s).length;
const sha = (s) => createHash("sha256").update(s).digest("hex");

// These targets are only graded after the search has selected a grammar on CORPUS.
const USDC = unit("USDC", 6), SOL = unit("SOL", 9), BTC = unit("BTC", 8);
export const evaluation = [
  program("escrow", [USDC], [frame("Escrow", "buyer:Pubkey held:USDC")],
    fn("fund", "amount:USDC", "buyer", "escrow:Escrow", ["in amount", "add escrow.held amount"]),
    fn("refund", "amount:USDC", "buyer", "escrow:Escrow", ["sub escrow.held amount", "out amount"])),
  program("payroll", [USDC], [frame("Budget", "cabal:Pubkey left:USDC"), frame("Payslip", "worker:Pubkey earned:USDC")],
    fn("accrue", "pay:USDC", "cabal", "budget:Budget payslip:Payslip:public", ["sub budget.left pay", "add payslip.earned pay"]),
    fn("cash_out", "pay:USDC", "worker", "payslip:Payslip", ["sub payslip.earned pay", "out pay"])),
  program("oracle", [USDC, unit("ETH", 18), unit("ETH_USDC", 8, ["USDC", "ETH"])], [frame("Oracle", "cabal:Pubkey eth:ETH_USDC")],
    fn("post", "px:ETH_USDC", "cabal", "oracle:Oracle", ["set oracle.eth px"])),
  program("raffle", [unit("TIX", 0)], [frame("Raffle", "cabal:Pubkey sold:TIX")],
    fn("issue", "count:TIX", "anon", "raffle:Raffle:public", ["add raffle.sold count"], true)),
  program("margin", [USDC, BTC, unit("BTC_USDC", 8, ["USDC", "BTC"])], [frame("Feed", "cabal:Pubkey btc:BTC_USDC"), frame("Margin", "owner:Pubkey btc:BTC owed:USDC", ["owed"])],
    fn("post_btc", "qty:BTC", "owner", "margin:Margin", ["in qty", "add margin.btc qty"]),
    fn("draw", "amt:USDC", "owner", "feed:Feed:read margin:Margin", ["within amt margin.btc feed.btc 10", "add margin.owed amt", "out amt"]),
    fn("repay", "amt:USDC", "owner", "margin:Margin", ["in amt", "sub margin.owed amt"])),
  program("arcade", [], [frame("Board", "cabal:Pubkey plays:u64")],
    fn("play", "n:u64", "anon", "board:Board:public", ["add board.plays n"])),
  program("treasury", [USDC], [frame("Treasury", "cabal:Pubkey reserve:USDC"), frame("Grants", "cabal:Pubkey paid:USDC")],
    fn("grant", "amt:USDC", "cabal", "treasury:Treasury grants:Grants", ["sub treasury.reserve amt", "add grants.paid amt"])),
  program("piggy", [SOL], [frame("Piggy", "owner:Pubkey sol:SOL")],
    fn("save", "lamports:SOL", "owner", "piggy:Piggy", ["in lamports", "add piggy.sol lamports"]),
    fn("spend", "lamports:SOL", "owner", "piggy:Piggy", ["sub piggy.sol lamports", "out lamports"])),
  program("settings", [], [frame("Config", "cabal:Pubkey fee_bps:u64 paused:bool")],
    fn("tune", "bps:u64 stop:bool", "cabal", "config:Config", ["set config.fee_bps bps", "set config.paused stop"])),
  program("bounty", [USDC], [frame("Bounty", "cabal:Pubkey pot:USDC")],
    fn("chip_in", "amt:USDC", "anon", "bounty:Bounty:public", ["in amt", "add bounty.pot amt"]),
    fn("award", "amt:USDC", "cabal", "bounty:Bounty", ["sub bounty.pot amt", "out amt"])),
  program("pawn", [USDC, unit("JUP", 6), unit("JUP_USDC", 8, ["USDC", "JUP"])], [frame("Desk", "cabal:Pubkey jup:JUP_USDC"), frame("Ticket", "owner:Pubkey jup:JUP debt:USDC", ["debt"])],
    fn("pledge", "qty:JUP", "owner", "ticket:Ticket", ["in qty", "add ticket.jup qty"]),
    fn("advance", "amt:USDC", "owner", "desk:Desk:read ticket:Ticket", ["within amt ticket.jup desk.jup 8", "add ticket.debt amt", "out amt"])),
  program("loyalty", [unit("PTS", 2)], [frame("Card", "owner:Pubkey pts:PTS")],
    fn("earn", "pts:PTS", "owner", "card:Card", ["add card.pts pts"], true),
    fn("gift", "pts:PTS", "owner", "card:Card friend:Card:public", ["sub card.pts pts", "add friend.pts pts"])),
];

/** Programs in a batch are separated by a line holding only ---, since typeshi itself has blank lines. */
export const SEPARATOR = /\r?\n[ \t]*---[ \t]*\r?\n/;
export const split = (raw) => raw.trim().split(SEPARATOR).map((s) => s.trim());

export function prompt(v, corpus, extra = "") {
  return [
    "Translate each task to its exact program, in order. Return only the programs. Put a line containing only --- between programs. No headings, code fences or explanations.",
    specOf(v).trimEnd(),
    ...(extra ? [extra.trimEnd()] : []),
    "",
    "Tasks:",
    ...corpus.map(intent),
  ].join("\n") + "\n";
}

/** Grade one saved batch strictly: the whole tree must match, and typeshi must pass `typeshi check`. */
export function grade(v, tasks, input, raw) {
  const answers = split(raw);
  const whole = answers.length === tasks.length;
  const rows = tasks.map((t, i) => {
    const text = answers[i] ?? "";
    let tree = null, error = null;
    try { tree = parseAny(text, v); } catch (e) { error = e.message; }
    const checked = v.kind === "code" && tree ? wasmCheck(text + "\n") : null;
    const exact = whole && !!tree && same(tree, t) && (v.kind !== "code" || checked.ok);
    return { task: t.name, tree, exact, parsed: !!tree, compiles: checked ? checked.ok : null, codes: checked?.codes ?? [], error, text };
  });
  const correct = rows.filter((r) => r.exact).length;
  const tokens = count(input) + count(raw);
  const out = {
    view: v.id, promptHash: sha(input), answerHash: sha(raw), roundTrip: roundTrips(v, tasks).ok,
    correct, total: tasks.length, misses: rows.filter((r) => !r.exact).map((r) => r.task),
    ...(v.kind === "code" ? { compiles: rows.filter((r) => r.compiles).length } : {}),
    prompt: count(input), reply: count(raw), tokens, perThousand: +(1000 * correct / tokens).toFixed(3),
  };
  return { out, rows };
}

/** The gate, summarized for the report: lossless on CORPUS, and the compiler's verdict on every tree. */
export function gate(v) {
  if (v.kind !== "code") return { lossless: roundTrips(v, CORPUS).ok };
  const ck = checkerAgrees(v, wasmCheck);
  return { lossless: roundTrips(v, CORPUS).ok, soundPass: ck.good.filter((g) => g.passes).length, sound: ck.good.length,
    brokenRefused: ck.bad.filter((b) => b.matched).length, broken: ck.bad.length, ok: lossless(v, wasmCheck).ok };
}

// Every held-out task is sound and new: it passes the compiler in each code view, and none is a training or
// reference program.
function checkTasks(tasks, views) {
  const seen = new Set([...CORPUS, ...NEGATIVES.map((n) => n.tree), SPEC_TREE].map((t) => t.name));
  for (const t of tasks) {
    if (seen.has(t.name)) throw Error("Task reuses a program name: " + t.name);
    seen.add(t.name);
    for (const v of views) {
      if (!roundTrips(v, [t]).ok) throw Error(`${v.id} loses ${t.name}`);
      if (v.kind === "code" && !wasmCheck(renderCode(t, v)).ok) throw Error(`${t.name} does not pass typeshi check in ${v.id}`);
    }
  }
}

// Select by reference text length on the six training programs only. No agent answers enter this step.
const cost = (v) => count(prompt(v, CORPUS)) + count(CORPUS.map((t) => renderAny(t, v)).join("\n---\n"));
export function search() {
  let state = 417;
  const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  let selected = BASE.code;
  const steps = [];
  for (let i = 1; i <= 8; i++) {
    // Pilot ids are code/pilotN, so they never collide with the dry generations in bench/generations.
    const candidates = Array.from({ length: 16 }, (_, j) => ({ ...mutate(selected, random, 0), id: `code/pilot${(i - 1) * 16 + j + 1}` }));
    const valid = candidates.filter((v) => lossless(v, wasmCheck).ok);
    const prior = cost(selected);
    for (const v of valid) if (cost(v) < cost(selected)) selected = v;
    steps.push({ generation: i, prior, tried: candidates.length, passedGate: valid.length, cost: cost(selected), selected: selected.id });
  }
  return { selected, steps };
}

const main = import.meta.url === new URL(process.argv[1], "file:").href;
if (main) {
  const { selected, steps } = search();
  const views = { A: BASE.code, B: selected, C: BASE.english };
  checkTasks(evaluation, Object.values(views));
  const plan = { seed: 417, train: CORPUS.length, broken: NEGATIVES.length, heldOut: evaluation.length, checker: "site/public/typeshi.wasm", steps, views };
  const mode = process.argv[2];
  const outputs = {}, parsed = {};
  for (const [key, v] of Object.entries(views)) {
    const input = prompt(v, evaluation);
    const path = file(key + ".prompt.txt");
    if (mode === "prepare") { writeFileSync(path, input); continue; }
    if (input !== readFileSync(path, "utf8")) throw Error("Changed prompt " + key);
    const { out, rows } = grade(v, evaluation, input, readFileSync(file(key + ".answer.txt"), "utf8"));
    outputs[key] = { ...out, gate: gate(v) };
    parsed[key] = rows.map((r) => r.tree);
  }
  const protocol = JSON.stringify(plan, null, 2) + "\n";
  if (mode === "prepare") {
    writeFileSync(file("plan.json"), protocol);
    console.log(steps, selected);
  } else {
    if (protocol !== readFileSync(file("plan.json"), "utf8")) throw Error("Changed search or grammar");
    const paired = (key) => pairReport(evaluation.map((t, i) => ({ task: t.name, a: parsed[key][i], b: parsed.C[i] })), evaluation);
    const { A, B } = outputs;
    const result = { outputs, pairs: { AC: paired("A"), BC: paired("B") },
      pilotPass: B.gate.ok && B.correct >= A.correct && B.correct * A.tokens > A.correct * B.tokens };
    const report = JSON.stringify(result, null, 2) + "\n";
    const target = file("../../src/app/scoreboard/pilot.json");
    if (mode === "write") writeFileSync(target, report);
    else if (report !== readFileSync(target, "utf8")) throw Error("Stale pilot report");
    console.log(report);
  }
}
