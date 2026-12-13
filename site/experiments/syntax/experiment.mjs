// Preregistered pilot for the benchmark grammar. No model credentials or network calls.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { encode } from "gpt-tokenizer/encoding/o200k_base";
import { BASE, CORPUS, LINES, intent, parse, render, roundTrips, same } from "../../../bench/evolve/tree.mjs";
import { mutate } from "../../../bench/evolve/evolve.mjs";
import { pairReport } from "../../../bench/evolve/pair.mjs";

const file = (name) => new URL(name, import.meta.url);
const count = (s) => encode(s).length;
const sha = (s) => createHash("sha256").update(s).digest("hex");
const program = (name, frames, ...fns) => ({name, frames, fns});
const fields = (s) => s ? s.split(" ").map((p) => p.split(":")) : [];
const record = (name, props) => ({name, fields: fields(props)});
const fn = (name, params, signer, ...operations) => ({
  name, params: fields(params), signer,
  steps: operations.map((operation) => {
    const [op, target, arg] = operation.split(" ");
    return {op, target, arg};
  }),
});

// These targets are only graded after the search has selected a grammar on CORPUS.
const evaluation = [
  program("library", [record("Shelf", "books:u64")],
    fn("return_book", "", null, "add shelf.books one")),
  program("weather", [record("Station", "operator:Pubkey high:i64 low:i64")],
    fn("measure", "min:i64 max:i64", "operator", "set station.high max", "set station.low min")),
  program("ticketing", [record("Show", "seats:u32 sold:u32")],
    fn("book", "qty:u32", null, "sub show.seats qty", "add show.sold qty"),
    fn("cancel", "qty:u32", null, "sub show.sold qty", "add show.seats qty")),
  program("scorecard", [record("Match", "referee:Pubkey home:u16 away:u16")],
    fn("point", "", "referee", "add match.home one"),
    fn("clear", "", "referee", "set match.home zero", "set match.away zero")),
  program("post", [record("Inbox", "queued:u64"), record("Archive", "stored:u64")],
    fn("move_mail", "count:u64", null, "add archive.stored count", "sub inbox.queued count")),
  program("solar", [record("Battery", "controller:Pubkey available:u64 limit:u64")],
    fn("charge", "watts:u64", "controller", "add battery.available watts"),
    fn("configure", "cap:u64", "controller", "set battery.limit cap"),
    fn("draw", "usage:u64", null, "sub battery.available usage")),
  program("inventory", [record("Stock", "available:u32 reserved:u32"), record("Sales", "completed:u32")],
    fn("reserve", "size:u32", null, "sub stock.available size", "add stock.reserved size"),
    fn("ship", "sold:u32", null, "sub stock.reserved sold", "add sales.completed sold")),
  program("audio", [record("Track", "level:u8 position:u64 muted:bool")],
    fn("seek", "frame:u64 volume:u8 mute:bool", null, "set track.position frame", "set track.muted mute", "set track.level volume")),
  program("readings", [record("Gauge", "owner:Pubkey value:i64"), record("History", "last:i64 samples:u32")],
    fn("write", "reading:i64", "owner", "set history.last gauge.value", "set gauge.value reading", "add history.samples one")),
  program("orchard", [record("Tree", "fruit:u32"), record("Basket", "count:u32"), record("Crate", "quantity:u32")],
    fn("pick", "n:u32", null, "sub tree.fruit n", "add basket.count n"),
    fn("pack", "", null, "add crate.quantity basket.count", "set basket.count zero")),
  program("attendance", [record("Class", "teacher:Pubkey present:u16 absent:u16 late:u16")],
    fn("mark_late", "", "teacher", "add class.late one", "sub class.absent one", "add class.present one"),
    fn("reset", "size:u16", "teacher", "set class.present zero", "set class.absent size", "set class.late zero")),
  program("conservation", [record("Reservoir", "manager:Pubkey volume:u64"), record("Canal", "flow:u64"), record("Meter", "ticks:u64")],
    fn("release", "litres:u64", "manager", "sub reservoir.volume litres", "add canal.flow litres", "add meter.ticks one"),
    fn("reclaim", "amount:u64", "manager", "add reservoir.volume amount", "sub canal.flow amount"),
    fn("reset", "", null, "set meter.ticks zero")),
];

function prompt(v, corpus) {
  return [
    "Translate each task to its exact program, in order. Return only the programs, one blank line between programs. No headings, code fences or explanations.",
    "Use the templates exactly, one line per item. Replace braces and their contents with values. No braces in the output.",
    "The fnSigned template replaces fn when a signer is given. Indent each step with two spaces. Empty parameter lists substitute the empty string.",
    'For fields and parameters use "' + v.item + '" where n is the name and t the type. Join list entries with "' + v.sep + '".',
    ...LINES.map(k => k + ": " + v.t[k]), "", ...corpus.map(intent),
  ].join("\n") + "\n";
}

// Select by reference text length on the original six programs only. No agent answers enter this step.
const cost = v => count(prompt(v, CORPUS)) + count(CORPUS.map(t => render(t, v)).join("\n"));
let state = 417;
const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
let selected = BASE.code;
const steps = [];
for (let i = 1; i <= 8; i++) {
  const candidates = Array.from({length: 16}, (_, j) => mutate(selected, random, (i - 1) * 16 + j + 1));
  const valid = candidates.filter(v => roundTrips(v, CORPUS).ok);
  const prior = cost(selected);
  for (const v of valid) if (cost(v) < cost(selected)) selected = v;
  steps.push({generation: i, prior, passed: valid.length, cost: cost(selected), selected: selected.id});
}
const views = {A: BASE.code, B: selected, C: BASE.english};
const plan = {seed: 417, train: CORPUS.length, heldOut: evaluation.length, steps, views};
const mode = process.argv[2];
const outputs = {}, parsed = {};
for (const [key, v] of Object.entries(views)) {
  const input = prompt(v, evaluation);
  const path = file(key + ".prompt.txt");
  if (mode === "prepare") {
    writeFileSync(path, input);
    continue;
  }
  if (input !== readFileSync(path, "utf8")) throw Error("Changed prompt " + key);
  const raw = readFileSync(file(key + ".answer.txt"), "utf8");
  const answers = raw.trim().split(/\r?\n[ \t]*\r?\n/);
  const trees = evaluation.map((_, i) => {
    try { return parse(answers[i], v); } catch { return null; }
  });
  parsed[key] = trees;
  const hits = evaluation.map((t, i) => answers.length === evaluation.length && same(t, trees[i]));
  const correct = hits.filter(Boolean).length;
  const tokens = count(input) + count(raw);
  outputs[key] = {view: v.id, promptHash: sha(input), answerHash: sha(raw), roundTrip: roundTrips(v, evaluation).ok,
    correct, total: hits.length, misses: evaluation.filter((_, i) => !hits[i]).map(t => t.name),
    prompt: count(input), reply: count(raw), tokens, perThousand: +(1000 * correct / tokens).toFixed(3)};
}
const protocol = JSON.stringify(plan, null, 2) + "\n";
if (mode === "prepare") {
  writeFileSync(file("plan.json"), protocol);
  console.log(steps,selected);
} else {
  if (protocol !== readFileSync(file("plan.json"), "utf8")) throw Error("Changed search or grammar");
  const paired = (key) => pairReport(evaluation.map((t,i) => ({task:t.name, a:parsed[key][i], b:parsed.C[i]})), evaluation);
  const {A, B} = outputs;
  const result = {outputs, pairs: {AC: paired("A"), BC: paired("B")},
    pilotPass: B.roundTrip && B.correct >= A.correct && B.correct * A.tokens > A.correct * B.tokens};
  const report = JSON.stringify(result, null, 2) + "\n";
  const target = file("../../src/app/scoreboard/pilot.json");
  if (mode === "write") writeFileSync(target, report);
  else if (report !== readFileSync(target, "utf8")) throw Error("Stale pilot report");
  console.log(report);
}
