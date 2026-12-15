"use client";

import { useEffect, useMemo, useState } from "react";
import { discover, target, type Era } from "@/lib/genesis";
import { founders, parseWorld, replay, type Input } from "@/lib/founders";
import { library } from "@/lib/rewrites";
import { synthesize } from "@/lib/genesis-code";
import { compact } from "@/lib/genesis-symbols";
import { compiler } from "@/lib/compiler";
import type { CompileResult } from "@/lib/types";
import Glyph from "@/components/ui/Glyph";

const primary = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control border-0 bg-brand px-5 py-2 text-small font-medium text-on-brand hover:bg-brand-hover";
const button = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control border border-line-strong bg-transparent px-4 py-2 text-small font-medium text-ink no-underline hover:bg-hover";
const download = (text: string) => "data:text/plain;charset=utf-8," + encodeURIComponent(text);
const bitCount = (num: number) => num === 1 ? "1 bit" : num + " bits";
const digits = (num: number, length: number) => num.toString(2).padStart(length, "0");

// A single live cell at the top. Draw every state with the exact Wolfram
// rule the agents saw. A row is time, a column is one cell on the ring.
function Field({ era }: { era: Era }) {
  const law = era.genome.law;
  const path = useMemo(() => {
    const size = 167;
    let row = Array.from({ length: size }, (_, i) => Number(i === (size - 1) / 2));
    const lit = [];
    for (let y = 0; y < 77; y++) {
      const next = [];
      for (let i = 0; i < size; i++) {
        if (row[i]) lit.push("M" + i + " " + y + "h.88v.88h-.88Z");
        const value = row[(i + size - 1) % size] * 4 + row[i] * 2 + row[(i + 1) % size];
        next.push(law >> value & 1);
      }
      row = next;
    }
    return lit.join("");
  }, [law]);
  return (
    <svg viewBox="0 0 167 77" className="block w-full text-brand-text" role="img" aria-label={"Rule " + law + " from one lit cell over 77 rows"}>
      <defs><pattern id="off-cells" width="1" height="1" patternUnits="userSpaceOnUse"><rect width=".3" height=".3" fill="currentColor" opacity=".22" /></pattern></defs>
      <rect width="167" height="77" fill="url(#off-cells)" />
      <path d={path} fill="currentColor" />
    </svg>
  );
}

const tabs = ["typeshi", "Rust", "Lean", "Signals"];
function Program({ era }: { era: Era }) {
  const [tab, choose] = useState(0);
  const [learned, setLearned] = useState<string[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/optimize", { signal: controller.signal }).then(r => r.json())
      .then(data => { if (!controller.signal.aborted) setLearned(library(data.recipes)); })
      .catch(() => { /* Keep the bundled generation path when offline. */ });
    return () => controller.abort();
  }, []);
  const program = useMemo(() => synthesize(era, learned), [era, learned]);
  const channel = useMemo(() => compact(era), [era]);
  const [output, setOutput] = useState<{ source: string; result?: CompileResult }>();
  useEffect(() => {
    let current = true;
    const source = program.source;
    compiler().compile(source, false).then(result => {
      if (current) setOutput({ source, result });
    }).catch(() => { if (current) setOutput({ source }); });
    return () => { current = false; };
  }, [program.source]);
  const pending = output?.source !== program.source;
  const result = pending ? undefined : output?.result;
  const signals = ["sender    " + channel.send.join(" "), ...Array.from({ length: channel.symbols }, (_, i) =>
    "read " + i + "    " + channel.read.slice(i * 8, i * 8 + 8).join(" "))].join("\n");
  const code = [program.source, result?.rust ?? (pending ? "Compiling…" : "Compiler unavailable"), program.proof, signals][tab];
  return (
    <div className="flex min-w-0 flex-col md:col-span-4 lg:col-span-6">
      <div role="group" aria-label="Program view" className="flex min-h-12 flex-wrap gap-x-3 border-b border-line bg-raised px-3 sm:gap-x-6 sm:px-5">
        {tabs.map((name, i) => <button type="button" key={name} aria-pressed={tab === i} onClick={() => choose(i)}
          className="min-h-12 cursor-pointer border-0 border-b-2 border-transparent bg-transparent px-0 text-small text-ink-2 hover:text-ink aria-pressed:border-brand aria-pressed:text-brand-text">{name}</button>)}
      </div>
      <div className="flex flex-1 flex-col justify-center px-3 py-4 sm:px-6">
        <pre tabIndex={0} aria-label={tabs[tab] + " output"} className="m-0 max-h-60 overflow-auto whitespace-pre-wrap font-mono text-code leading-[1.85] text-ink sm:text-small">{code.split(/\b(deadass|pub|fn|let|predict|theorem|def|u8)\b/g).map((token, i) =>
          i % 2 ? <span key={i} className={token === "predict" ? "text-(--syntax-string)" : "text-brand-text"}>{token}</span> : token)}</pre>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line px-3 py-3 text-small sm:px-5">
        <span role="status" className="inline-flex items-center gap-2 text-ink-2">{pending ? "Compiling…" : result?.ok ? <><Glyph name="done" className="text-brand-text" /> Compiled in this browser</> : "Compilation unavailable"}</span>
        <span className="font-mono text-code text-ink-2">{program.baseline} → {program.bytes} bytes</span>
      </div>
      {program.kind === "Learned expression" && <a href="https://labs.tickerz.com/#evolution" className="px-3 py-2 text-small text-brand-text sm:px-5">Shortened by a rule learned at Tickerz Labs</a>}
      <div className="flex flex-wrap items-center gap-x-4 border-t border-line bg-raised px-3 py-1 text-small sm:px-5">
        {[[program.source, "predict.shi"], [program.proof, "predict.lean"], [channel.proof, "signal.lean"]].map(([data, name]) =>
          <a key={name} download={name} href={download(data)} className="inline-flex min-h-11 items-center gap-1 text-ink-2 no-underline hover:text-ink hover:underline"><Glyph name="code" />{name}</a>)}
      </div>
    </div>
  );
}

function Predictions({ era }: { era: Era }) {
  const [inspect, set] = useState<number | null>(null);
  const input = inspect ?? era.heldOut[0];
  const { send, read } = era.culture;
  const prediction = (x: number) => read[send[x >> 2] * 8 + (x & 7)];
  return (
    <details className="mt-2 text-small text-ink-2">
      <summary className="min-h-11 cursor-pointer py-3 text-ink">Inspect all 32 predictions</summary>
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-8 lg:grid-cols-16">
        {Array.from({length: 32}, (_, x) => <button key={x} type="button" onClick={() => set(x)} aria-pressed={input === x}
          className={"min-h-11 min-w-0 cursor-pointer rounded-control border border-line bg-sunk px-1 py-1 font-mono text-label aria-pressed:border-ink " + (prediction(x) === target(era.genome, x) ? "text-brand-text" : "text-error")}>
          {digits(x,5)}<br />{prediction(x) === target(era.genome, x) ? "Hit" : "Miss"}
        </button>)}
      </div>
      <p className="font-mono text-code">{era.heldOut.includes(input) ? "Unseen" : "Training"} · Left {digits(input >> 2, 3)} sends {send[input >> 2]} · Right {digits(input & 7, 3)} predicts {prediction(input)} · Target {target(era.genome, input)}</p>
    </details>
  );
}

export default function Experiment() {
  const [input, set] = useState<Input>(founders[0]);
  const [index, select] = useState(4);
  const [auto, run] = useState(false);
  const [invalid, warn] = useState(false);
  const eras = useMemo(() => discover(input.genome, input.seed, 6), [input]);
  const i = Math.min(index, eras.length - 1);
  const era = eras[i];
  const { law, goal, symbols } = era.genome;
  const channel = useMemo(() => compact(era), [era]);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (query.size === 0) return;
    const custom = parseWorld(query);
    if (!custom) { warn(true); return; }
    set(custom);
    select(/^[1-6]$/.test(query.get("era") ?? "") ? Number(query.get("era")) - 1 : 0);
  }, []);
  useEffect(() => {
    if (!auto) return;
    const tick = setInterval(() => {
      if (document.hidden) return;
      if (i < eras.length - 1) select(i + 1);
      else run(false);
    }, 2500);
    return () => clearInterval(tick);
  }, [auto, i, eras.length]);
  const fields = ["law", "goal", "symbols", "seed"] as const;
  const story = goal === 150 ? "Will an odd number of the next three cells light up?"
    : goal === 104 ? "Will exactly two of the next three cells light up?"
    : goal === 36 ? "Will the next middle cell disagree with both neighbors?" : undefined;
  const field = "mt-1 block min-h-11 w-full min-w-0 rounded-control border border-line-strong bg-raised px-2 text-body text-ink";
  return (
    <>
      <div className="mt-7 grid min-w-0 overflow-hidden rounded-card border border-line-strong bg-terminal md:grid-cols-8 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col border-b border-line md:col-span-4 md:border-r md:border-b-0 lg:col-span-6">
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-line bg-raised px-3 py-2 font-mono text-code text-ink-2 sm:px-5">
            <span>Rule {law} · Goal {goal}</span><span>{symbols} {symbols === 1 ? "symbol" : "symbols"}</span>
          </div>
          <div className="flex flex-1 items-center justify-center py-4 sm:py-6"><Field era={era} /></div>
          <div className="border-t border-line px-3 py-4 text-small text-ink-2 sm:px-5">{story ?? "Predict the bit that goal " + goal + " assigns to the next three cells."}</div>
        </div>
        <Program era={era} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Generation">
          <span className="mr-2 text-small text-ink-2">Generation</span>
          {eras.map((_, n) => <button type="button" key={n} aria-pressed={i === n} onClick={() => { run(false); select(n); }}
            className="min-h-11 min-w-11 cursor-pointer rounded-control border border-transparent bg-transparent px-1 font-mono text-small text-ink-2 hover:bg-hover aria-pressed:border-brand aria-pressed:text-brand-text">{n+1}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={primary} onClick={() => { if (!auto && i >= eras.length - 2) select(0); run(!auto); }}>
            <Glyph name={auto ? "close" : "play"} /> {auto ? "Stop" : i >= eras.length - 2 ? "Play from start" : "Play generations"}
          </button>
          <a className={button} href={replay(input) + "&era=" + (i + 1)}><Glyph name="link" /> Replay link</a>
        </div>
      </div>
      {invalid && <p role="alert" className="text-error">Invalid world. Showing the reference run.</p>}
      <div className="mt-6 grid grid-cols-2 gap-4 border-y border-line py-5 sm:grid-cols-4">
        {[
          ["Training", era.training * 24 + "/24"], ["Unseen", era.unseen * 8 + "/8"], ["No signal", era.silent * 32 + "/32"], ["Signal size", channel.originalBits + " → " + bitCount(channel.bits)],
        ].map(([label, value]) => <div className="min-w-0" key={label}><div className="text-small text-ink-2">{label}</div>
          <div className="mt-1 text-section leading-tight tracking-tight tabular-nums">{value}</div></div>)}
      </div>
      {era.final === 1 && channel.bits === 1 && law === 150 && goal === 150 && <p className="mb-2 mt-5 max-w-[68ch] text-body text-ink-2">
        The program found a shortcut. Only the first, middle and last cells matter.
        One bit from the left is enough for the right side to predict the answer.
      </p>}
      <Predictions era={era} />
      <details className="text-small text-ink-2">
        <summary className="min-h-11 cursor-pointer py-3 text-ink">How the rules, goals and code evolve</summary>
        <div className="grid gap-x-10 sm:grid-cols-2">
          <div>
            <p>Each cell takes its next value from itself and its neighbors. The rule assigns a bit to each of eight possible triples. The goal assigns a yes or no to the three future cells. The picture starts with one lit cell. Testing covers all 32 five-cell windows.</p>
            <p>One agent sees the left three bits. Its partner sees the right three. We evolve their signal and response tables on 24 windows. Eight stay unseen until scoring. The silent comparison predicts from the right side alone.</p>
          </div>
          <div>
            <p>After the first generation, the search varies the rule, goal and alphabet. New pairs can inherit earlier tables. Selection rewards training results, improvement, useful signals and new tasks. Scores across different tasks can fall.</p>
            <p>The compiler receives the shortest matching program we found. Lean can check all 32 outputs and the raw score. The signal proof checks a smaller alphabet that preserves the answers, including errors. Byte counts compare source files. <a href="https://github.com/tickerzhq/typeshi/tree/main/site/src/lib">Inspect the algorithms</a></p>
          </div>
        </div>
      </details>
      <details className="text-small text-ink-2">
        <summary className="min-h-11 cursor-pointer py-3 text-ink">Design a new world</summary>
        <form className="grid grid-cols-2 items-end gap-3 py-3 sm:grid-cols-4 md:grid-cols-5" key={replay(input)} onSubmit={e => {
          e.preventDefault();
          const params = new URLSearchParams();
          new FormData(e.currentTarget).forEach((value,key) => params.set(key, String(value)));
          const next = parseWorld(params);
          if (!next) { warn(true); return; }
          set(next); warn(false); select(0); run(false);
        }}>
          {fields.map(name => <label className="min-w-0 capitalize" key={name}>{name}
            {name === "symbols" ? <select name={name} className={field} defaultValue={input.genome.symbols}>{[1,2,4,8].map(n => <option key={n}>{n}</option>)}</select>
              : <input className={field} name={name} type="number" required min={name === "seed" ? 1 : 0} max={name === "seed" ? 65535 : 255}
                defaultValue={name === "seed" ? input.seed : input.genome[name]} />}
          </label>)}
          <button className={button} type="submit">Run world</button>
        </form>
        <p>Rule and goal are eight-bit truth tables (0–255). Choose one symbol to remove communication. A seed from 1 to 65,535 sets the training split and mutations.</p>
      </details>
    </>
  );
}
