"use client";

import { useEffect, useState } from "react";
import { featureNames, initialPolicy } from "@/lib/question-model";
import type { nextRound } from "@/lib/question-round";
import { Pattern } from "./SignalLab";
import Glyph from "./ui/Glyph";

type Round = ReturnType<typeof nextRound>;
const controls = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line-strong bg-transparent px-3 text-small font-medium text-ink no-underline hover:bg-hover cursor-pointer";
const labels = [["learned", "Learning model"], ["fixed", "Fixed rule"], ["random", "Random"]] as const;
const percent = (x: number) => (100 * x).toFixed(1) + "%";

export default function QuestionLab() {
  const [vector, setVector] = useState(false);
  const [inspect, setInspect] = useState<number | null>(null);
  const [rows, setRows] = useState<Round[]>([]);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [failed, setFailed] = useState(false);
  const last = rows.at(-1);
  const current = rows.find(r => r.generation === inspect) ?? last;
  const stopped = paused || hidden || failed;
  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);
  useEffect(() => {
    if (stopped) return;
    let worker: Worker;
    try {
      worker = new Worker(new URL("./question.worker.ts", import.meta.url), { type: "module" });
    } catch {
      setFailed(true);
      return;
    }
    let timer = 0;
    function run(generation: number, weights: number[]) {
      worker.postMessage({ generation, weights });
    }
    worker.onmessage = ({ data }: MessageEvent<Round>) => {
      setRows(previous => [...previous.slice(-63), data]);
      timer = window.setTimeout(() => run(data.generation + 1, data.weights), 1800);
    };
    worker.onerror = () => setFailed(true);
    run((last?.generation ?? 0) + 1, last?.weights ?? initialPolicy());
    return () => { clearTimeout(timer); worker.terminate(); };
    // Each worker owns its sequence until paused. Resume at the most recent weights.
  }, [stopped]);
  const state = failed ? "Worker unavailable" : stopped ? "Paused" : last ? "Learning" : "Starting";
  const exportData = JSON.stringify({
    version: 1, task: "eight lights", features: featureNames, recent: rows,
  }, null, 2);
  const received = current && (vector ? current.latent : current.received);
  const bitString = (x: number) => x.toString(2).padStart(8, "0");
  const utc = (t: number) => new Date(t).toISOString().slice(11, 19);
  return (
    <>
    <div id="exchange" className="grid-page mt-7 gap-y-4">
      <div className="col-span-full min-w-0 overflow-hidden rounded-card border border-line-strong bg-terminal md:col-span-5 lg:col-span-7">
        <div role="group" aria-label="Signal channel" className="grid grid-cols-2 border-b border-line bg-raised">
          {["Eight bits", "Internal activations"].map((name, i) => (
            <button key={name} type="button" aria-pressed={vector === Boolean(i)} onClick={() => setVector(Boolean(i))}
              className="min-h-12 min-w-0 cursor-pointer border-0 border-b-2 border-transparent bg-transparent px-2 py-2 text-small font-medium text-ink-2 hover:text-ink aria-pressed:border-brand aria-pressed:text-brand-text">
              {name}
            </button>
          ))}
        </div>
        <div className="px-3 py-4 sm:px-6 sm:py-6">
          <div className="flex flex-wrap items-center justify-between gap-x-4 font-mono text-label text-ink-2">
            <span>{inspect ? "Inspecting" : stopped ? "Paused" : "Live in this tab"} · {current ? utc(current.timestamp) + " UTC" : "Connecting"}</span>
            {current && <span>Round {current.generation}</span>}
          </div>
          {current && received !== undefined ? (
            <>
              <div className="my-6 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center text-ink-3 sm:my-10">
                <Pattern value={current.sample} name="Sender" />
                <Glyph name="next" />
                {vector ? (
                  <div className="min-w-0">
                    <p className="m-0 text-small text-ink-2">Vector</p>
                    <svg viewBox="0 0 108 108" className="w-full max-w-32" aria-label="Eight activation values" role="img">
                      <path d="M0 54H108" stroke="currentColor" />
                      {current.vector.map((x, i) => {
                        const v = 43 * x / Math.max(1, ...current.vector.map(Math.abs));
                        return <rect key={i} x={5 + i * 13} y={54 - Math.max(0, v)} width="7" height={Math.abs(v)}
                          fill="currentColor" className={x > 0 ? "text-brand-text" : "text-ink-2"} />;
                      })}
                    </svg>
                    <p className="m-0 font-mono text-label text-ink-2">8 values</p>
                  </div>
                ) : <Pattern value={current.sent} name="Signal" message />}
                <Glyph name="next" />
                <Pattern value={received} name="Receiver" />
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line pt-4">
                <span className={received === current.sample ? "text-brand-text" : "text-warn"}>
                  {received === current.sample ? "Pattern recovered" : "Different pattern"}
                </span>
                <code className="text-small text-ink-2">{vector ? current.latentHits : current.learned}/64 this round</code>
              </div>
              {vector ? (
                <>
                  <div className="mt-4 grid grid-cols-4 gap-1 font-mono text-label text-ink-2">{current.vector.map((x, i) =>
                    <span key={i} className="rounded-tag bg-raised py-2 text-center">{x.toFixed(3)}</span>)}</div>
                  <p className="mb-0 mt-3 text-small text-ink-2">Eight real numbers pass directly between networks through a linear map. It gets all 192 training examples, so the scores use different budgets.</p>
                </>
              ) : (
                <>
                  <p className="mt-3 mb-2 text-small text-ink-2">Four messages the model asked to translate</p>
                  <div className="grid gap-1 sm:grid-cols-2">
                    {current.pairs.map(([a, b], i) => <code className="rounded-tag bg-raised px-2 py-2 text-center text-label text-ink-2" key={i}>{bitString(a)} → {bitString(b)}</code>)}
                  </div>
                  <p className="mb-0 mt-3 text-small text-ink-2">Receiver got <code>{bitString(current.delivered)}</code> after translation.</p>
                </>
              )}
            </>
          ) : <p className="my-12 text-ink-2">{failed ? "Training unavailable. Try reloading the page." : "Initializing the networks…"}</p>}
        </div>
      </div>
    <div className="col-span-full min-w-0 md:col-span-3 lg:col-span-5">
    <div className="overflow-hidden rounded-card border border-line-strong bg-terminal [overflow-wrap:anywhere]">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-2 border-b border-line bg-raised px-4 py-1 text-small text-ink-2">
        <span className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${stopped ? "bg-ink-3" : "bg-brand"}`} />{state}
        </span>
        <code data-round={last?.generation ?? 0}>Round {last?.generation ?? 0}</code>
      </div>
      <div className="px-4 py-4">
        <p className="m-0 text-small text-ink-2">Exact matches · Last {rows.length} {rows.length === 1 ? "round" : "rounds"}</p>
        <div className="mt-4 grid gap-3">
          {labels.map(([key, label], i) => {
            const rate = rows.length ? rows.reduce((sum, r) => sum + r[key] / r.total, 0) / rows.length : 0;
            return (
              <div key={key}>
                <div className="flex flex-wrap justify-between gap-x-2 text-small">
                  <span>{label}</span><code className="tabular-nums">{last ? percent(rate) : "…"}</code>
                </div>
                <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                  <div style={{ width: percent(rate) }} className={`h-full rounded-full ${i === 0 ? "bg-brand" : i === 1 ? "bg-ink-2" : "bg-ink-3"}`} />
                </div>
              </div>
            );
          })}
        </div>
        <p className="mb-2 mt-6 text-small text-ink-2">Model accuracy by round</p>
        <div className="flex h-16 items-end gap-px border-b border-line" aria-hidden="true">
          {rows.map(r => <span key={r.generation} className="block max-w-3 flex-1 bg-brand"
            style={{ height: percent(r.learned / r.total) }} />)}
        </div>
        <p className="mb-0 mt-3 text-small text-ink-2">{last
          ? `This round, the model matched ${last.learned}/${last.total}. The fixed rule matched ${last.fixed}/${last.total}.`
          : "Starting two pairs locally."}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-raised p-3">
        <button type="button" className={controls} onClick={() => {setInspect(null); setPaused(!paused); setFailed(false);}}>
          {paused ? "Resume" : "Pause"}
        </button>
        <button type="button" className={controls} onClick={() => {setPaused(true); setInspect(null); setRows([]); setFailed(false);}}>
          <Glyph name="reset" /> Reset
        </button>
        {last && <a className={controls} download={`typeshi-model-${last.generation}.json`}
          href={`data:application/json;charset=utf-8,${encodeURIComponent(exportData)}`}>
          Save weights
        </a>}
      </div>
      <p className="m-0 p-4 text-small text-ink-2">Eight-bit channel. Pauses in the background. No model API calls.</p>
    </div>
    </div>
    </div>
    {current && <details className="mt-4 text-small text-ink-2">
      <summary className="min-h-11 cursor-pointer py-3 text-ink">See the model weights · Round {current.generation}</summary>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {featureNames.map((key, i) => <div key={key} className="border-t border-line py-3">
          <div>{key}</div><code className="text-brand-text">{current.weights[i].toFixed(6)}</code>
        </div>)}
      </div>
    </details>}
    <div className="mt-8 border-t border-line pt-5">
      <h2 className="m-0 text-lede font-medium">Recent exchanges</h2>
      <p className="mt-1 mb-4 text-small text-ink-2">Select a round to pause and inspect one of its 64 messages. Times are UTC.</p>
      {rows.slice(-8).reverse().map(r => (
        <button type="button" key={r.generation} onClick={() => { setPaused(true); setInspect(r.generation); document.getElementById("exchange")?.scrollIntoView(); }}
          aria-pressed={inspect === r.generation}
          className="grid min-h-14 w-full cursor-pointer grid-cols-2 items-center gap-x-2 gap-y-1 border-0 border-t border-line bg-transparent py-3 text-left font-mono text-code text-ink-2 hover:bg-hover aria-pressed:bg-raised sm:grid-cols-4">
          <span>{utc(r.timestamp)}</span><span>#{r.generation}</span>
          <span>{vector ? "8 values" : bitString(r.sent)}</span>
          <span className={(vector ? r.latent : r.received) === r.sample ? "text-brand-text" : "text-warn"}>
            {(vector ? r.latent : r.received) === r.sample ? "Matched" : "Missed"}
          </span>
        </button>
      ))}
    </div>
    </>
  );
}
