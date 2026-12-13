"use client";

import { useMemo, useState } from "react";
import { encode, decode, train, TEST, TRAIN, ROUNDS } from "@/lib/signals";
import { learnTranslation } from "@/lib/translate";
import { signalProof } from "@/lib/signal-proof";
import Glyph from "./ui/Glyph";

const bytes = Array.from({ length: 256 }, (_, i) => i);
const bits = bytes.slice(0, 8);
const labels = ["Start", "Train", "Swap", "Translate"];
const next = ["Train both pairs", "Swap receiver", "Learn translation", "New pairs"];
const hints = [
  "The networks start with random weights. Neither knows how to read a signal.",
  "Each pair learned its own code. Now send the same signal to the other receiver.",
  "The message is unchanged. The new receiver learned different meanings.",
  "The translator learned which bits to reorder or invert by comparing both pairs’ messages.",
];
const digits = (x: number) => x.toString(2).padStart(8, "0");
const button = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 border-0 bg-transparent text-small font-medium text-ink-2 hover:text-ink";

function run(seed: number, stage: number) {
  const a = train(seed, stage ? ROUNDS : 0);
  const b = stage ? train(seed + 1) : a;
  const send = (x: number) => encode(a.sender, x);
  const receive = (x: number) => decode(stage < 2 ? a.receiver : b.receiver, x);
  const translate = stage === 3
    ? learnTranslation(TRAIN.map(x => [send(x), encode(b.sender, x)]))
    : (x: number) => x;
  const hits = TEST.map(x => receive(translate(send(x))) === x);
  const exact = hits.every(Boolean) && TRAIN.every(x => receive(translate(send(x))) === x);
  const proof = stage === 3 && exact ? signalProof(bytes.map(send), bytes.map(translate), bytes.map(receive)) : "";
  return { send, translate, receive, hits, proof };
}

// Eight radial marks display the actual channel bits. The networks never see this drawing.
function Pattern({ value, name, message = false }: { value: number; name: string; message?: boolean }) {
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
  const { send, translate, receive, hits, proof } = useMemo(() => run(seed, stage), [seed, stage]);
  const count = hits.filter(Boolean).length;
  const input = TEST[index];
  const signal = send(input);
  const delivered = translate(signal);
  const output = receive(delivered);
  function advance() {
    if (stage === 3) {
      setSeed(seed + 2);
      setIndex(0);
      setStage(0);
    } else setStage(stage + 1);
  }
  return (
    <div className="@container overflow-hidden rounded-card border border-line-strong bg-terminal">
      <div className="grid grid-cols-4 border-b border-line bg-raised" role="group" aria-label="Experiment stage">
        {labels.map((name, i) => (
          <button key={name} type="button" aria-pressed={stage === i} onClick={() => setStage(i)}
            className="min-h-12 cursor-pointer border-0 border-b-2 border-transparent bg-transparent px-1 text-small font-medium text-ink-2 hover:text-ink aria-pressed:border-brand aria-pressed:text-brand-text">{name}</button>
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
        <div role="status" className="mt-4">
          <p className="m-0 font-medium text-ink"><span className="font-mono">{count}/{TEST.length}</span> unseen patterns matched</p>
          <p className="mt-1 mb-0 text-small text-ink-2">{hints[stage]}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-raised px-3 py-3 sm:px-5">
        <button type="button" onClick={advance}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-brand px-4 text-small font-medium text-on-brand hover:bg-brand-hover">
          {next[stage]} <Glyph name={stage === 3 ? "reset" : "next"} />
        </button>
        {proof ? (
          <a className={`${button} no-underline`} download={`typeshi-signals-${seed}.lean`}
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
