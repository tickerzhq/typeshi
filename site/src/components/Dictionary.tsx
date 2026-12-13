"use client";

import { useEffect, useMemo, useState } from "react";
import type { Dictionary as Data } from "@/lib/symbols";
import { evolveRing, initial, length } from "@/lib/ring";
import Glyph from "./ui/Glyph";

const half = "col-span-full min-w-0 md:col-span-4 lg:col-span-6";
const link = "inline-flex min-h-11 items-center gap-1 text-small text-ink-2 no-underline hover:text-brand-text";

export default function Dictionary({ title, description, data }: { title:string; description:string; data:Data }) {
  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const word = data.words[index];
  const rows = useMemo(() => evolveRing(word.outputs, initial), [word]);
  const last = rows.length-1;
  const [step, setStep] = useState(last);
  const paths = useMemo(() => rows.map((row, y) =>
    row.map((v,x) => v ? `M${x*10} ${y*10}h8v8h-8Z` : "").join("")), [rows]);
  useEffect(() => {
    if (!running) return;
    if (step >= last) { setRunning(false); return; }
    const t = setTimeout(() => setStep(step + 1), 105);
    return () => clearTimeout(t);
  }, [running, step, last]);
  return (
    <section id="symbols" aria-labelledby="symbols-h" data-sec="" className="frame pt-12 [overflow-wrap:anywhere] md:pt-20">
      <div className="grid-page items-start gap-y-5 border-t border-line pt-6 md:pt-8">
        <div className={half}>
          <h2 className="m-0 text-section font-medium leading-tight tracking-tight" id="symbols-h">{title}</h2>
          <p className="mt-3 mb-5 max-w-[44ch] text-lede text-ink-2">{description}</p>
          <div className="grid max-w-[34rem] grid-cols-4 gap-2" role="group" aria-label="Choose a program">
            {data.words.map((w,i) => <button key={w.code} aria-pressed={i===index} aria-label={"Program "+w.code}
              onClick={() => {setIndex(i);setRunning(false);setStep(last);}}
              className="min-h-11 min-w-0 cursor-pointer rounded-control border border-line bg-raised px-2 py-3 font-mono text-label text-ink-2 transition-colors hover:border-ink-2 aria-pressed:border-brand-text aria-pressed:text-brand-text">
              <svg className="mx-auto mb-2 block w-full max-w-16" viewBox="0 0 78 38" fill="currentColor" aria-hidden="true">
                {[...w.outputs].map((v,k) => <rect key={k} x={k%8*10} y={Math.floor(k/8)*10} rx="1" width="8" height="8" opacity={v==="1" ? 1 : 0.13} />)}
              </svg>
              {w.code}
            </button>)}
          </div>
          <details className="mt-3 max-w-[54ch] text-small text-ink-2">
            <summary className="min-h-11 cursor-pointer py-3 text-ink">Does a shorter name save anything?</summary>
            <p>We gave four-bit names to the eight most common predictions across 64 worlds. In the next 64, {data.used} of {data.testSize} programs reused a name. Including the dictionary, the predictions took {data.encoded.toLocaleString("en-US")} bits instead of {data.raw.toLocaleString("en-US")}.</p>
            <p>Each mark shows a program’s answers to all 32 inputs. We measured the bits needed to send those answers. Source code and proof files are separate.</p>
            <p><a href="/api/symbols">Get the dictionary</a> · <a href="https://github.com/tickerzhq/typeshi/blob/main/site/src/lib/symbols.ts">Reproduce the result</a></p>
          </details>
        </div>
        <div className={half}>
          <div className="overflow-hidden rounded-card border border-line-strong bg-terminal">
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 border-b border-line px-4 font-mono text-code text-ink-2">
              <span>Program {word.code}</span><span>Step {step} / {last}</span>
            </div>
            <svg className="block w-full text-brand-text" viewBox={`-18 -18 ${length*10+34} ${rows.length*10+34}`} fill="currentColor" role="img"
              aria-label={`Program ${word.code} on a ring of ${length} cells. ${rows[step].filter(Boolean).length} lit at step ${step}.`}>
              <path d={paths.slice(0,step).join("")} />
              <path className="text-warn" d={paths[step]} />
            </svg>
            <div className="flex flex-wrap items-center gap-x-4 border-t border-line px-4 py-1">
              <button className="inline-flex min-h-11 cursor-pointer items-center gap-2 border-none bg-transparent p-0 text-small text-ink hover:text-brand-text"
                onClick={() => {if (step===last) setStep(0); setRunning(!running);}}>
                <Glyph name={step===last ? "reset" : running ? "pause" : "play"} />
                {step===last ? "Replay" : running ? "Pause" : "Play"}
              </button>
              <input type="range" aria-label="World step" className="m-0 h-11 min-w-0 flex-1 cursor-pointer accent-brand" min={0} max={last} value={step}
                onChange={e => {setRunning(false);setStep(+e.target.value);}} />
            </div>
          </div>
          <div className="flex flex-wrap gap-x-5">
            <a className={link} href={`/genesis?law=110&goal=150&symbols=2&seed=${word.seed}&era=${word.era}`}>See how it evolved <Glyph name="next" /></a>
            {[["shi",word.source],["lean",word.proof]].map(([ext,file]) => <a key={ext} className={link} href={"data:text/plain;charset=utf-8,"+encodeURIComponent(file)} download={word.code+"."+ext}>{word.code}.{ext} <Glyph name="upload" /></a>)}
          </div>
        </div>
      </div>
    </section>
  );
}
