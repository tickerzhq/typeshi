#!/usr/bin/env node
// Pays the answers a model writes while it trains.   node bench/result/reward.mjs <tasks.jsonl> <tock|ts> [programs at once]
// One line in, { "answers": [{ "task", "text", "finished" }] }, and one line out, a verdict for each: "right", or why not.
//
// All or nothing: a program is paid when it is right on every input. The right answers never enter the process that runs the program.
// That process is Node with --permission: no files, no network, no other process, no environment. It runs one program and ends.
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { stripTypeScriptTypes } from "node:module";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { SOLVE } from "../gpu/lib.mjs";
import { base } from "../loop/kit.mjs";
import { programOf } from "../train/data.mjs";
const { same } = await import(join(SOLVE, "lib.mjs"));
// The first input that stops a program ends it: it is not paid whatever the rest say. Each input gets a context of its own.
const CHILD = `const vm=require("vm");let t="";process.stdin.on("data",d=>t+=d).on("end",()=>process.stdout.write(JSON.stringify(JSON.parse(t).map(({source,call,program,inputs})=>{const out=[];let s;try{s=new vm.Script(source)}catch{return[{err:"does not parse"}]}
const ask=new vm.Script("(()=>{try{const r="+call+";return JSON.stringify({ok:r===undefined?null:r})}catch(e){return JSON.stringify({err:String(e&&e.message||e).slice(0,160)})}})()");
for(const i of inputs){let o;try{const c=vm.createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}});s.runInContext(c,{timeout:1000});c.__p=program;c.__i=JSON.stringify(i);const r=ask.runInContext(c,{timeout:1000});o=typeof r==="string"&&r.length<1e5?JSON.parse(r):{err:"no answer"}}catch(e){o={err:String(e&&e.message||e).slice(0,160)}}out.push(o);if(!("ok" in o))break}return out}))))`;
const FLAGS = ["--permission", "--stack-size=4000", "--max-old-space-size=256", "--no-warnings", "-e", CHILD];
const NET = process.allowedNodeEnvironmentFlags.has("--allow-net"); // a Node that can deny the network by itself
if (!NET && process.platform !== "linux") throw new Error("use a Node whose --permission has --allow-net");
const [cmd, args] = NET ? [process.execPath, FLAGS] : ["unshare", ["--user", "--map-root-user", "--net", process.execPath, ...FLAGS]];

/** The outputs of some programs, or null when their process had to be stopped. */
const run = (jobs) => new Promise((ok) => {
  const c = spawn(cmd, args, { stdio: ["pipe", "pipe", "ignore"], env: { PATH: process.env.PATH } }); let o = "";
  const t = setTimeout(() => c.kill("SIGKILL"), 20_000);
  c.stdout.setEncoding("utf8").on("data", (d) => { o += d; });
  c.on("error", () => {}); c.stdin.on("error", () => {});
  c.on("close", (code) => { clearTimeout(t); try { const r = JSON.parse(o); ok(code === 0 && r.length === jobs.length ? r : null); } catch { ok(null); } });
  c.stdin.end(JSON.stringify(jobs));
});
const TOCK = base("g1b").source;
/** Verdicts on rows of { lang, program, cases }. Sixteen share a process, and when one of them brings it down each is run again alone. */
export async function check(rows, atOnce) {
  const out = [], open = [];
  rows.forEach(({ lang, program: p, cases }, i) => {
    if (!p?.trim()) return (out[i] = "no answer");
    if (lang === "ts") try { p = stripTypeScriptTypes(p.replace(/^export (default )?/gm, "")); } catch { return (out[i] = "does not parse"); }
    const inputs = cases.map((c) => c[0]); open.push({ i, cases, job: lang === "ts" ? { source: p, call: "solve(JSON.parse(__i))", program: "", inputs } : { source: TOCK, call: "run(__p,JSON.parse(__i))", program: p, inputs } });
  });
  const said = (cases, got) => { if (!got) return "stopped the grader"; const bad = got.findIndex((o, i) => !("ok" in o && same(o.ok, cases[i][1]))); return bad >= 0 ? ("err" in got[bad] ? "stopped" : "a wrong value") : got.length === cases.length ? "right" : "stopped the grader"; };
  await Promise.all(Array.from({ length: atOnce }, async () => { while (open.length) { const part = open.splice(0, 16), got = await run(part.map((x) => x.job)); for (const [k, x] of part.entries()) out[x.i] = said(x.cases, got ? got[k] : (await run([x.job]))?.[0]); } }));
  return out;
}
export async function pay(lang, tasks, answers, atOnce) {
  const got = await check(answers.map((a) => { const t = tasks.get(a.task); return { lang, program: a.finished ? programOf(t.name, { finish: "stop", text: a.text }) : null, cases: t.cases }; }), atOnce);
  return got.map((v, i) => (answers[i].finished ? v : "cut off"));
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [file, lang, n = "2"] = process.argv.slice(2), tasks = new Map(readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l)).map((t) => [t.id, t]));
  for await (const l of createInterface({ input: process.stdin })) process.stdout.write(JSON.stringify(await pay(lang, tasks, JSON.parse(l).answers, Number(n))) + "\n");
}
