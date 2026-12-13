// An error-driven change to the syntax instructions, tested on a second, disjoint batch.
// Neither the grammar nor the strict grader accepts an extra spelling.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { encode } from "gpt-tokenizer/encoding/o200k_base";
import { intent, parse, roundTrips, same } from "../../../bench/evolve/tree.mjs";

const file = (name) => new URL(name, import.meta.url);
const read = (name) => readFileSync(file(name), "utf8");
const plan = JSON.parse(read("plan.json"));
const batch = (s) => s.trim().split(/\r?\n[ \t]*\r?\n/);
const decode = (s, v) => { try { return parse(s, v); } catch { return null; } };
const hash = (s) => createHash("sha256").update(s).digest("hex");
const size = (s) => encode(s).length;

// Use only failed parses from B. A diagnostic probe may suggest guidance for a future call.
// Never normalize a scored reply. No test answer is used to construct the guidance.
const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const hints = new Set();
let recoveredParses = 0;
for (const code of batch(read("B.answer.txt"))) {
  if (decode(code, plan.views.B)) continue;
  const digits = [...code.matchAll(/\b[0-9]\b/g)].map(m => m[0]);
  if (!digits.length || !decode(code.replace(/\b[0-9]\b/g, n => words[n]), plan.views.B)) continue;
  recoveredParses++;
  for (const digit of digits) hints.add(words[digit]);
}
const guidance = hints.size ? "Arguments must be identifiers or paths. Preserve these words exactly as identifiers: " + [...hints].sort().join(", ") + ".\n" : "";
const types = (s) => s ? s.split(" ").map(x => x.split(":")) : [];
function task(name, records, ...functions) {
  const frames = Object.entries(records).map(([name, s]) => ({name, fields: types(s)}));
  const fns = functions.map(([name, ps, signer, ...ops]) => ({ name, params: types(ps), signer,
    steps: ops.map(s => { const [op, target, arg] = s.split(" "); return {op, target, arg}; }) }));
  return {name, frames, fns};
}

const tasks = [
  task("rainfall", {Cloud:"drops:u64"}, ["rain","delta:u64",null,"add cloud.drops delta"]),
  task("turnstile", {Gate:"entered:u32 left:u32"}, ["enter","",null,"add gate.entered one"], ["leave","",null,"add gate.left one"]),
  task("kiln", {Thermostat:"admin:Pubkey heat:i32 on:bool"}, ["control","target:i32 active:bool","admin","set thermostat.on active","set thermostat.heat target"]),
  task("reading_list", {Reader:"user:Pubkey progress:u32 saved:u32"}, ["restart","","user","set reader.saved reader.progress","set reader.progress zero"]),
  task("supply", {Bin:"spare:u64", Line:"waiting:u64"}, ["restock","packs:u64",null,"add bin.spare packs","sub line.waiting packs"]),
  task("garden", {Bed:"plants:u64 blooms:u64",Log:"visits:u32"}, ["inspect","flowers:u64",null,"set bed.blooms flowers","add log.visits one"]),
  task("parking", {Garage:"free:u32 occupied:u32"}, ["arrive","",null,"sub garage.free one","add garage.occupied one"], ["depart","",null,"sub garage.occupied one","add garage.free one"]),
  task("parcel", {Crate:"packer:Pubkey load:u64 weight:u64 sealed:bool"}, ["pack","mass:u64 count:u64","packer","add crate.load count","add crate.weight mass"],["seal","flag:bool","packer","set crate.sealed flag"]),
  task("timepiece", {Clock:"hour:u8 minute:u8 second:u8"}, ["set_time","hour:u8 minute:u8",null,"set clock.hour hour","set clock.minute minute","set clock.second zero"]),
  task("darkroom", {Camera:"width:u32 height:u32",Photo:"width:u32 height:u32"}, ["capture","",null,"set photo.height camera.height","set photo.width camera.width"]),
  task("publishing", {Draft:"author:Pubkey revision:u32",Backup:"last:u32"}, ["revise","","author","set backup.last draft.revision","add draft.revision one"],["discard","","author","set draft.revision backup.last"]),
  task("workshop", {Board:"owner:Pubkey backlog:u16",Desk:"active:u16",Archive:"done:u16"}, ["start","n:u16","owner","sub board.backlog n","add desk.active n"],["finish","m:u16","owner","add archive.done m","sub desk.active m"]),
];
const mode = process.argv[2];
const result = {recoveredParses, guidance, outputs:{}};
for (const [key, view, extra] of [["D","B",""], ["E","B",guidance], ["F","A",guidance]]) {
  const grammar = plan.views[view];
  const input = read(view + ".prompt.txt").split("\n\n")[0] + "\n" + extra + "\n" + tasks.map(intent).join("\n") + "\n";
  if (mode === "prepare") {
    writeFileSync(file(key + ".prompt.txt"), input);
    continue;
  }
  if (input !== read(key + ".prompt.txt")) throw Error("Changed prompt " + key);
  const raw = read(key + ".answer.txt");
  const parts = batch(raw);
  const misses = tasks.filter((task, i) => parts.length !== tasks.length || !same(decode(parts[i], grammar),task)).map(t => t.name);
  const correct = tasks.length - misses.length;
  const tokens = size(input) + size(raw);
  result.outputs[key] = {view:grammar.id, promptHash:hash(input), answerHash:hash(raw), roundTrip:roundTrips(grammar,tasks).ok,
    correct, total:tasks.length, misses, prompt:size(input), reply:size(raw), tokens, perThousand:+(1000*correct/tokens).toFixed(3)};
}
if (mode !== "prepare") {
  const report = JSON.stringify(result,null,2) + "\n";
  const target = file("../../src/app/scoreboard/feedback.json");
  if (mode === "write") writeFileSync(target,report);
  else if (readFileSync(target,"utf8") !== report) throw Error("Stale feedback report");
  console.log(report);
}
