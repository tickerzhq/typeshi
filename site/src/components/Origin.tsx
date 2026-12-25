"use client";

import { useEffect, useMemo, useState } from "react";
import Tablet from "@/components/Tablet";
import { ANSWERS, cellOf, DOUBLE, FAILED, SORT } from "@/lib/marks";
import { clean, hand, invent, mark, read, STEPS } from "@/lib/tongue";

const LAST = STEPS.length - 1;

/** Type anything. Two networks invented the marks when the page opened, and a third never met them. */
export function Speak({ prompt, partner, stranger, again }: { prompt: string; partner: string; stranger: string; again: string }) {
  const [text, setText] = useState("hello"), [seed, setSeed] = useState(3), [step, setStep] = useState(LAST);
  const pair = useMemo(() => invent(seed), [seed]), other = useMemo(() => invent(seed + 500_000)[LAST], [seed]), flip = useMemo(() => hand(pair[LAST]), [pair]), now = pair[step];
  const practise = (next: number) => { setSeed(next); setStep(matchMedia("(prefers-reduced-motion: reduce)").matches ? LAST : 0); };
  useEffect(() => {
    const asked = Number(new URLSearchParams(location.search).get("seed"));
    practise(Number.isInteger(asked) && asked > 0 && asked < 500_000 ? asked : 1 + Math.floor(Math.random() * 499_998));
  }, []);
  useEffect(() => {
    if (step >= LAST) return;
    const t = setTimeout(() => setStep(step + 1), step === 0 ? 900 : 260);
    return () => clearTimeout(t);
  }, [step, seed]);
  const said = clean(text), n = said.length;
  return (
    <>
      <label className="block">
        <span className="sr-only">{prompt}</span>
        <input value={text} onChange={e => setText(clean(e.target.value).slice(0, 20))} maxLength={40} placeholder={prompt} spellCheck={false} autoComplete="off" autoCapitalize="none"
          className="w-full rounded-none border-0 border-b-2 border-ink bg-transparent px-0 pt-1 pb-2 font-display text-heading leading-none tracking-tight caret-(--stone-clay) outline-none focus-visible:border-(--stone-clay) text-ink placeholder:text-ink-3" />
      </label>
      <div className="speech" data-said={said} style={{ "--phone": n <= 6 ? 3 : n <= 12 ? 4 : 5, "--wide": Math.max(5, Math.min(n, 10)) } as React.CSSProperties}>
        {[...said].map((c, i) => c === " " ? <span key={i} /> : <Tablet key={i} bits={mark(now, c) ^ flip} kind={step < LAST ? "basalt" : said.slice(0, i).split(" ").length % 2 ? "bone" : "clay"} />)}
      </div>
      <div className="grid grid-cols-2 gap-x-4">
        <div className="min-w-0"><div className="text-small text-ink-2">{partner}</div><output data-hears="partner" className="mt-1 block min-h-[1.2em] font-display text-title leading-none wrap-anywhere">{read(now, now, said)}</output></div>
        <div className="min-w-0"><div className="text-small text-ink-2">{stranger}</div><output data-hears="stranger" className="mt-1 block min-h-[1.2em] font-display text-title leading-none text-error wrap-anywhere">{read(now, other, said)}</output></div>
      </div>
      <button type="button" onClick={() => practise(seed % 499_999 + 1)} className="mt-6 min-h-12 cursor-pointer md:self-start rounded-control border-0 bg-ink px-6 font-sans text-body font-medium text-page hover:opacity-85">{again}</button>
    </>
  );
}

const CHOICES = [[1, 3, 4], [2, 6, 8], [8, 2, 6]];
const SAID = ["Close. That is only the first mark.", "Yes. Nobody told you what either mark means.", "Close. That is only the second mark."];

/** Two marks from bench/wordless and what they do to three numbers, then both at once. */
export function Read() {
  const [picked, setPicked] = useState<number | null>(null), right = picked === 1;
  const sheet = (name: string, bits: number[], from: number[], to: React.ReactNode, kind: "bone" | "clay") => (
    <li>
      <div role="img" aria-label={name} className="flex">{bits.map((b, i) => <Tablet key={i} bits={b} kind={kind} className={bits.length > 1 ? "w-1/2" : "w-full"} />)}</div>
      <div className="mt-3 flex items-baseline justify-between font-display text-subhead leading-none tabular-nums md:text-section lg:text-title"><span>{from.join(" ")}</span> <span className="sr-only">becomes</span> <span className="text-(--syntax-string)">{to}</span></div>
    </li>
  );
  return (
    <>
      <ul className="reading">
        {sheet("First mark", [SORT], [8, 1, 5], "1 5 8", "bone")}
        {sheet("Second mark", [DOUBLE], [3, 1, 4], "6 2 8", "bone")}
        {sheet("First mark, then second mark", [SORT, DOUBLE], [4, 1, 3], right ? "2 6 8" : "?", "clay")}
      </ul>
      <div role="group" aria-label="What do 4 1 3 become?" className="mt-6 grid grid-cols-3 gap-2 md:max-w-[36rem]">
        {CHOICES.map((c, i) => <button key={i} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)} className="min-h-16 cursor-pointer rounded-control border border-line-strong bg-transparent font-display text-section tabular-nums text-ink hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-page">{c.join(" ")}</button>)}
      </div>
      <p role="status" className="mt-4 mb-0 min-h-[1.5em] text-lede">{picked === null ? "" : SAID[picked]}</p>
    </>
  );
}

/** Twelve programs one learner wrote after seeing only examples. The one that does not work is black stone. */
export function Answers({ label }: { label: string }) {
  return (
    <div role="img" aria-label={label} className="answers">
      {ANSWERS.map((program, i) => <div key={i} className="flex">{[...program].map((g, j) => <Tablet key={j} bits={cellOf(g)} kind={i === FAILED ? "basalt" : i % 3 ? "bone" : "clay"} />)}</div>)}
    </div>
  );
}
