"use client";

import { useState } from "react";
import { swapSignals } from "@/lib/remix";
import Glyph from "./ui/Glyph";

function wave(signal: number) {
  return Array.from({length: 65}, (_,i) => i + "," + (10 - 8 * Math.sin(Math.PI * i * (signal + 1) / 32)).toFixed(2)).join(" ");
}
const waves = [0,1,2,3].map(wave);

export default function SignalKeys({ map, examples, onChange }: {
  map: string; examples: [number, number][]; onChange: (next: string) => void;
}) {
  const [picked, pick] = useState<number | null>(null);
  const [hint, showHint] = useState(false);
  function choose(index: number) {
    if (picked === null) return pick(index);
    if (picked !== index) onChange(swapSignals(map, picked, index));
    pick(null);
  }
  return (
    <div className="mx-4 border-t border-line pb-4 @[26rem]:mx-6">
      <div className="flex flex-wrap items-center justify-between gap-x-2 text-small">
        <span aria-live="polite" className="font-medium">{picked === null ? "Swap two signals" : "Swap " + picked + " with…"}</span>
        <button type="button" onClick={() => showHint(!hint)} aria-expanded={hint} aria-controls="signal-hint"
          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-end gap-1 border-0 bg-transparent px-0 text-small text-ink-2 hover:text-ink">
          {hint ? "Hide hint" : "Hint"} <Glyph name="expand" className={hint ? "rotate-180" : ""} />
        </button>
      </div>
      <div id="signal-hint" hidden={!hint} className="pb-3 text-small text-ink-2">
        Match A’s signals to B’s. The groups usually send these pairs.
        <div className="mt-1 flex flex-wrap justify-between gap-x-2">
          {examples.map(([a,b],i) => <span key={i}>{["North","East","South"][i]} <code className={Number(map[a]) === b ? "text-brand-text" : "text-warn"}>{a}→{b}</code></span>)}
        </div>
      </div>
      <div role="group" aria-label="Swap signals" className="grid grid-cols-2 gap-2 @[15rem]:grid-cols-4" onKeyDown={e => { if (e.key === "Escape") pick(null); }}>
        {[...map].map((value, i) => (
          <button type="button" key={i} onClick={() => choose(i)}
            aria-pressed={picked === i}
            className="group flex min-h-12 min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-control border border-line-strong bg-raised px-1 py-1 font-mono text-code text-ink transition-colors hover:border-brand-text aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-on-brand @[30rem]:flex-row @[30rem]:gap-3">
            <span className="inline-flex items-center gap-1"><span className="sr-only">Signal </span>{i}<Glyph name="next" /><span className="sr-only"> sends </span>{value}</span>
            <svg viewBox="0 0 64 20" className="w-10 max-w-full text-brand-text group-aria-pressed:text-on-brand @[30rem]:w-12" aria-hidden="true">
              <polyline points={waves[+value]} fill="none" stroke="currentColor" strokeWidth="2.5" />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}
