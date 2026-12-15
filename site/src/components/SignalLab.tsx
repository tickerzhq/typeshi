"use client";

import { useEffect, useMemo, useState } from "react";
import { encode, decode, train, TEST, TRAIN, ROUNDS } from "@/lib/signals";
import { learnTranslation, selectMessages, shuffledTraining } from "@/lib/translate";
import { signalProof, signalSource } from "@/lib/signal-proof";
import Glyph from "./ui/Glyph";

const bytes = Array.from({ length: 256 }, (_, i) => i);
const bits = bytes.slice(0, 8);
const labels = ["Start", "Train", "Swap", "Translate"];
const next = ["Train both pairs", "Swap receiver", "Learn translation", "New pairs"];
const hints = [
  "The networks start with random weights. Neither knows how to read a signal.",
  "Each pair learned its own code. Now send the same signal to the other receiver.",
  "The message is unchanged. The new receiver learned different meanings.",
  "The translator chose which messages to ask for. Compare with four at random or the full set.",
];
const methods = ["4 chosen", "4 random", "All 192"];
const explanations = [
  hints[3],
  "The same translator gets a random sample. The two networks stay exactly the same.",
  "The translator sees every training message in both codes. The 64 test patterns stay hidden.",
];
const digits = (x: number) => x.toString(2).padStart(8, "0");
const button = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 border-0 bg-transparent text-small font-medium text-ink-2 hover:text-ink";

function run(seed: number, stage: number, method: number, budget: number) {
  const a = train(seed, stage ? ROUNDS : 0);
  const b = stage ? train(seed + 1) : a;
  const send = (x: number) => encode(a.sender, x);
  const receive = (x: number) => decode(stage < 2 ? a.receiver : b.receiver, x);
  const pool = shuffledTraining(TRAIN, seed);
  const selected = method === 0 && stage === 3
    ? selectMessages(pool.map(send), 4).map(i => pool[i])
    : method === 1 ? pool.slice(0, 4) : pool;
  const examples: [number, number][] = stage === 3 ? selected.map(x => [send(x), encode(b.sender, x)]) : [];
  const translate = stage === 3
    ? learnTranslation(method === 2 ? examples : examples.slice(0, budget))
    : (x: number) => x;
  const hits = TEST.map(x => receive(translate(send(x))) === x);
  const exact = hits.every(Boolean) && TRAIN.every(x => receive(translate(send(x))) === x);
  const proof = stage === 3 && exact ? signalProof(bytes.map(send), bytes.map(translate), bytes.map(receive)) : "";
  const source = proof ? signalSource(bytes.map(send), bytes.map(translate), bytes.map(receive)) : "";
  return { send, translate, receive, hits, proof, examples, source };
}

// Eight radial marks display the actual channel bits. The networks never see this drawing.
export function Pattern({ value, name, message = false }: { value: number; name: string; message?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1">
      <span className="text-small text-ink-2">{name}</span>
      <svg viewBox="0 0 108 108" className="w-full max-w-32" aria-hidden="true">
        {message ? (
          <g fill="none" stroke="currentColor" className="text-brand-text">
            <circle cx="54" cy="54" r="43" strokeDasharray="1 4" />
            <circle cx="54" cy="54" r="8" strokeWidth="3" />
            {bits.map(i => (
              <g key={i} transform={`rotate(${45 * i} 54 54)`} strokeWidth="3" strokeLinecap="round">
                {(value >> (7 - i)) & 1
                  ? <path d="M54 46V15 M48 21L54 15L60 21" />
                  : <path d="M54 35V31" />}
              </g>
            ))}
          </g>
        ) : bits.map(i => {
          const on = (value >> (7 - i)) & 1;
          const pos = i < 4 ? i : i + 1;
          return <circle key={i} cx={24 + pos % 3 * 30} cy={24 + Math.floor(pos / 3) * 30}
            r={on ? 10 : 7} strokeWidth="2" stroke="currentColor" fill={on ? "currentColor" : "none"}
            className={on ? "text-brand-text" : "text-ink-3"} />;
        })}
      </svg>
      <code className="font-mono text-label text-ink-2">{digits(value)}</code>
    </div>
  );
}

export default function SignalLab() {
  const [stage, setStage] = useState(0);
  const [index, setIndex] = useState(0);
  const [seed, setSeed] = useState(1);
  const [method, setMethod] = useState(0);
  const [budget, setBudget] = useState(4);
  const [sharing, setSharing] = useState("");
  const { send, translate, receive, hits, proof, examples, source } = useMemo(
    () => run(seed, stage, method, budget), [seed, stage, method, budget]);
  useEffect(() => {
    function restore() {
      const m = location.hash.match(/^#signals=v1-([1-9]\d{0,8})-([0-3])-(\d{1,2})-([0-2])-([1-4])$/);
      if (!m || Number(m[3]) >= TEST.length) return;
      setSeed(Number(m[1]));
      setStage(Number(m[2]));
      setIndex(Number(m[3]));
      setMethod(Number(m[4]));
      setBudget(Number(m[5]));
      document.getElementById("signals")?.scrollIntoView();
    }
    restore();
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, []);
  async function share() {
    try {
      const url = new URL("/lab", location.origin);
      url.hash = `signals=v1-${seed}-${stage}-${index}-${method}-${budget}`;
      await navigator.clipboard.writeText(url.href);
      setSharing("Link copied");
    } catch {
      setSharing("Copy failed");
    }
    setTimeout(() => setSharing(""), 1800);
  }
  const count = hits.filter(Boolean).length;
  const input = TEST[index];
  const signal = send(input);
  const delivered = translate(signal);
  const output = receive(delivered);
  function advance() {
    if (stage === 3) {
      setSeed(seed >= 999999998 ? 1 : seed + 2);
      setMethod(0);
      setBudget(4);
      setIndex(0);
      setStage(0);
    } else setStage(stage + 1);
  }
  return (
    <div className="@container [overflow-wrap:anywhere] overflow-hidden rounded-card border border-line-strong bg-terminal">
      <div className="grid grid-cols-4 border-b border-line bg-raised" role="group" aria-label="Experiment stage">
        {labels.map((name, i) => (
          <button key={name} type="button" aria-pressed={stage === i} onClick={() => setStage(i)}
            className="min-h-12 min-w-0 cursor-pointer border-0 border-b-2 border-transparent bg-transparent px-1 text-small font-medium text-ink-2 hover:text-ink aria-pressed:border-brand aria-pressed:text-brand-text">{name}</button>
        ))}
      </div>
      <div className="px-3 py-4 sm:px-5">
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center text-ink-3">
          <Pattern value={input} name="Sender" />
          <Glyph name="next" />
          <Pattern value={delivered} name={stage === 3 ? "Translated" : "Signal"} message />
          <Glyph name="next" />
          <Pattern value={output} name={stage < 2 ? "Partner" : "Stranger"} />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2">
          <button className={button} type="button" onClick={() => setIndex((index + 1) % TEST.length)}>
            <Glyph name="shuffle" /> Next pattern
          </button>
          <span className={hits[index] ? "text-small text-brand-text" : "text-small text-ink-2"}>
            {hits[index] ? "Exact match" : "Different pattern"}
          </span>
        </div>
        <div className="grid grid-cols-[repeat(64,1fr)] gap-px" aria-hidden="true">
          {hits.map((hit, i) => <span key={i} className={`block h-4 rounded-sm ${hit ? "bg-brand" : "bg-line-strong"} ${index === i ? "outline-2 outline-ink" : ""}`} />)}
        </div>
        {stage === 3 && (
          <div role="group" aria-label="Translation examples" className="mt-4 grid grid-cols-3 gap-1 rounded-control bg-raised p-1">
            {methods.map((name, i) => (
              <button key={name} type="button" aria-pressed={method === i}
                onClick={() => { setMethod(i); setBudget(4); }}
                className="min-h-11 min-w-0 cursor-pointer rounded-control border border-transparent bg-transparent px-1 text-small font-medium text-ink-2 hover:text-ink aria-pressed:border-line-strong aria-pressed:bg-sunk aria-pressed:text-brand-text">
                {name}
              </button>
            ))}
          </div>
        )}
        <div role="status" className="mt-4">
          <p className="m-0 font-medium text-ink"><span className="font-mono">{count}/{TEST.length}</span> unseen patterns matched</p>
          <p className="mt-1 mb-0 text-small text-ink-2">{stage === 3 ? explanations[method] : hints[stage]}</p>
        </div>
        {stage === 3 && method !== 2 && (
          <details className="mt-1 text-small text-ink-2">
            <summary className="min-h-11 cursor-pointer py-3 font-medium text-ink">Teach one example at a time · {budget}/4</summary>
            <p className="mt-0 mb-2">Choose a row to learn from that message and every one above it.</p>
            {examples.map(([from, to], i) => (
              <button key={i} type="button" aria-pressed={i + 1 === budget} aria-label={`Learn from first ${i + 1}`}
                className={`${button} w-full flex-wrap justify-between border-t border-line px-1 hover:bg-hover`}
                onClick={() => setBudget(i + 1)}>
                <span className={i < budget ? "text-brand-text" : "text-ink-3"}>{i + 1}</span>
                <code className="text-code">{digits(from)} → {digits(to)}</code>
                {i < budget ? <Glyph name="done" className="text-brand-text" /> : <span className="w-4" />}
              </button>
            ))}
          </details>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-raised px-3 py-3 sm:px-5">
        <button type="button" onClick={advance}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control border-0 bg-brand px-4 text-small font-medium text-on-brand hover:bg-brand-hover">
          {next[stage]} <Glyph name={stage === 3 ? "reset" : "next"} />
        </button>
        <button className={button} type="button" onClick={share} aria-label="Copy experiment link">
          <Glyph name="link" /> <span aria-live="polite">{sharing || "Share"}</span>
        </button>
        {source && (
          <a className={`${button} no-underline`} download={`typeshi-signals-${seed}-${method}-${budget}.shi`}
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(source)}`}>
            <Glyph name="code" /> Save .shi
          </a>
        )}
        {proof ? (
          <a className={`${button} no-underline`} download={`typeshi-signals-${seed}-${method}-${budget}.lean`}
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(proof)}`}>
            <Glyph name="proof" /> Lean proof
          </a>
        ) : <span className="font-mono text-label text-ink-2">Seeds {seed} · {seed + 1}</span>}
      </div>
      {stage === 3 && <p className="m-0 px-3 py-3 text-small text-ink-2 sm:px-5">
        <code>{digits(signal)} → {digits(delivered)}</code> · {proof
          ? "Check all 256 inputs in Lean. The proof covers these three tables only."
          : "Some inputs failed the full check. This run has no proof."}
      </p>}
    </div>
  );
}
