"use client";

import { useEffect, useState } from "react";
import type { Replay } from "@/lib/inheritance";
import { compiler } from "@/lib/compiler";
import { handoff } from "@/lib/handoff";
import { remixLink } from "@/lib/remix";
import Glyph from "./ui/Glyph";

const action = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1 border-0 bg-transparent px-0 text-small text-ink-2 no-underline hover:text-brand-text";
const percentage = (n: number, total: number) => (100 * n / total).toFixed(1) + "%";

function Timeline({ seed, map }: { seed: number; map: string }) {
  const [rows, setRows] = useState<Replay | null>(null);
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  const [mixed, setMixed] = useState(true);
  useEffect(() => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./inheritance.worker.ts", import.meta.url), { type: "module" });
    } catch {
      setFailed(true);
      return;
    }
    worker.onmessage = ({ data }: MessageEvent<Replay>) => {
      setStep(data.length / 2 - 1);
      setRows(data);
      worker.terminate();
    };
    worker.onerror = () => { worker.terminate(); setFailed(true); };
    worker.postMessage({seed, map});
    return () => worker.terminate();
  }, [seed, map]);
  if (failed) return <p role="status">Simulation worker unavailable. Try another browser or <a href="/lab/inheritance.json">see the study</a>.</p>;
  if (!rows) return <p role="status">Simulating 1,000 generations…</p>;
  const row = rows[2 * step + Number(mixed)];
  const elapsed = (row.generation - rows[0].generation).toLocaleString("en-US");
  return (
    <div className="@container mt-2 border-t border-line pt-3 text-small">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <span className="font-medium tabular-nums">+{elapsed} generations</span>
        <div role="group" aria-label="Population history" className="flex flex-wrap">
          {["Apart","Mixed"].map((label,i) => <button key={label} type="button" onClick={() => setMixed(Boolean(i))}
            aria-pressed={Boolean(i)===mixed}
            className="min-h-11 cursor-pointer border-0 border-b-2 border-transparent bg-transparent px-3 text-small text-ink-2 hover:text-ink aria-pressed:border-brand aria-pressed:text-brand-text">{label}</button>)}
        </div>
      </div>
      <input type="range" aria-label="Replay generation" aria-valuetext={elapsed+" generations"} min={0} max={rows.length/2-1}
        value={step} onChange={e=>setStep(+e.target.value)} className="m-0 block h-11 w-full cursor-pointer accent-brand" />
      <div aria-live="polite" aria-atomic="true">
        {(["plain","saved","updated"] as const).map((name,i) => (
          <div key={name} className="grid min-h-8 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 py-1 @[15rem]:grid-cols-[6em_1fr_6ch]">
            <span>{["Direct","This map","Retrained"][i]}</span>
            <span className="col-span-2 row-start-2 h-2 overflow-hidden rounded-tag bg-raised @[15rem]:col-span-1 @[15rem]:row-auto">
              <span className={name==="saved" ? "block h-full bg-brand" : "block h-full bg-ink-3"} style={{width: percentage(row[name],row.total)}} />
            </span>
            <span className="text-right font-mono text-code">{percentage(row[name],row.total)}</span>
          </div>
        ))}
      </div>
      <p className="mb-0 mt-2 text-ink-2">{mixed ? "At +1, the groups trade half their members." : "The groups evolve separately."} This map stays fixed. The retrained translator gets three new examples at each snapshot.</p>
      <a className={action} download={"world-"+seed+"-"+map+".json"} href={"data:application/json,"+encodeURIComponent(JSON.stringify(rows))}>Download both runs <Glyph name="upload" /></a>
    </div>
  );
}

export default function SignalReplay({ seed, map, manual, reset, reference, difference }: {
  seed: number; map: string; manual: boolean; reset: () => void; reference: string; difference: number;
}) {
  const [run, setRun] = useState(false);
  const [shared, setShared] = useState<"ready" | "copied" | "manual">("ready");
  const [build, setBuild] = useState("Compiling…");
  const { source, proof } = handoff(map);
  const path = remixLink(seed, map);
  const gap = Math.abs(difference).toLocaleString("en-US");
  const comparison = difference === 0
    ? "You matched the learned translator at " + reference + "."
    : gap + (difference > 0 ? " more " : " fewer ") + (Math.abs(difference) === 1 ? "route" : "routes") +
      " than the learned translator (" + reference + ").";
  useEffect(() => {
    let active = true;
    compiler().compile(source, false).then(result => {
      if (active) setBuild(result.ok ? "Compiled in your browser" : "Compilation failed");
    }, () => { if (active) setBuild("Compiler unavailable"); });
    return () => { active = false; };
  }, [source]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + path);
      setShared("copied");
    } catch { setShared("manual"); }
  }
  return (
    <div className="min-w-0 border-t border-line px-4 pt-3 pb-2 text-small sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <span>{manual ? "Your translator" : "Learned translator"} <code className="text-brand-text">{map}</code></span>
        {manual && <button type="button" className={action} onClick={reset}><Glyph name="reset" /> Reset signals</button>}
      </div>
      <p className="mb-2 mt-1 text-ink-2">{manual ? comparison : "The translator learned from three examples."} Lean checks that every signal survives a round trip.</p>
      <div className="flex flex-wrap items-center gap-x-5">
        <button type="button" aria-expanded={run} onClick={()=>setRun(!run)} className={action+" font-medium text-brand-text!"}>
          <Glyph name={run ? "close" : "play"} />{run ? "Close replay" : "Run 1,000 generations"}
        </button>
        <button type="button" onClick={copy} className={action}><Glyph name="link" />{shared==="copied" ? "Link copied" : "Copy link"}</button>
      </div>
      {shared==="manual" && <input className="block min-h-11 w-full border border-line-strong bg-raised text-body text-ink" aria-label="Share link" readOnly onFocus={e=>e.target.select()} value={location.origin + path} />}
      {run && <Timeline seed={seed} map={map} />}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 border-t border-line pt-1">
        {[["shi", source], ["lean", proof]].map(([extension, data]) =>
          <a key={extension} className={action} href={"data:text/plain;charset=utf-8,"+encodeURIComponent(data)} download={"translator-"+seed+"."+extension}>
            <Glyph name="upload" /> translator.{extension}
          </a>
        )}
        <span role="status" className="text-label text-ink-2">{build}</span>
      </div>
    </div>
  );
}
