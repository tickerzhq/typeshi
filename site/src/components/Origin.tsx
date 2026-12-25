"use client";

import { useEffect, useMemo, useState } from "react";
import { Mark } from "@/components/ClayWall";
import { ANSWERS, cellOf, DOUBLE, FAILED, SORT } from "@/lib/marks";
import { clean, hand, invent, mark, read, STEPS } from "@/lib/tongue";

const LAST = STEPS.length - 1;

/** Type anything. Two networks invented the marks when the page opened, and a third never met them. */
export function Speak({ prompt, partner, stranger, again }: { prompt: string; partner: string; stranger: string; again: string }) {
  const [text, setText] = useState("hello stranger"), [seed, setSeed] = useState(3), [step, setStep] = useState(LAST);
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
  const said = clean(text), words = said.split(" ").filter(Boolean);
  return (
    <>
      <label className="mt-3 block">
        <span className="sr-only">{prompt}</span>
        <input value={text} onChange={e => setText(clean(e.target.value).slice(0, 22))} maxLength={40} placeholder={prompt} spellCheck={false} autoComplete="off" autoCapitalize="none"
          className="w-full rounded-none border-0 border-b border-line-strong bg-transparent px-0 pt-1 pb-3 font-sans text-heading font-light tracking-tight caret-brand outline-none focus-visible:border-brand focus-visible:shadow-[0_1px_0_var(--accent-fill)] text-ink placeholder:text-ink-2" />
      </label>
      <div className="-mx-[1.2vw] [--longest:1] flex min-h-[9rem] flex-1 flex-wrap content-center gap-x-[clamp(1.25rem,6vw,6rem)] py-3" data-said={said} style={{ "--longest": Math.max(1, ...words.map(w => w.length)) } as React.CSSProperties}>
        {words.map((w, i) => <span key={i} className="flex flex-wrap">{[...w].map((c, j) => <Mark key={j} bits={mark(now, c) ^ flip} pale={step === LAST} className="w-[clamp(min(2.4rem,16vw),min(11vw,21svh,90vw/var(--longest)),11rem)]" />)}</span>)}
      </div>
      <div className="grid gap-x-10 gap-y-4 border-t border-line-strong pt-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <div className="min-w-0"><div className="text-small text-ink-2">{partner}</div><output data-hears="partner" className="block min-h-[1.2em] text-title font-light wrap-anywhere">{read(now, now, said)}</output></div>
        <div className="min-w-0"><div className="text-small text-ink-2">{stranger}</div><output data-hears="stranger" className="block min-h-[1.2em] text-title font-light text-error wrap-anywhere">{read(now, other, said)}</output></div>
        <button type="button" onClick={() => practise(seed % 499_999 + 1)} className="min-h-11 cursor-pointer justify-self-start rounded-control border-0 bg-brand px-5 font-sans text-body font-medium text-on-brand hover:bg-brand-hover">{again}</button>
      </div>
    </>
  );
}

const CHOICES = [[1, 3, 4], [2, 6, 8], [8, 2, 6]];
const SAID = ["Close. That is only the first mark.", "Yes. Nobody told you what either mark means.", "Close. That is only the second mark."];

/** Two marks from bench/wordless and what they do to three numbers, then both at once. */
export function Read() {
  const [picked, setPicked] = useState<number | null>(null), right = picked === 1;
  const sheet = (name: string, bits: number[], from: number[], to: React.ReactNode) => (
    <li className="flex items-center gap-5 border-t border-line-strong py-3 md:block md:py-6">
      <div role="img" aria-label={name} className="flex w-[min(8rem,34vw)] shrink-0 md:w-auto">{bits.map((b, i) => <Mark key={i} bits={b} pale={bits.length === 1 || right} className={bits.length > 1 ? "w-1/2 max-w-[11rem]" : "w-3/4 md:w-1/2 md:max-w-[11rem]"} />)}</div>
      <div className="min-w-0 text-subhead font-light tabular-nums [word-spacing:0.18em] md:mt-4 md:text-section lg:text-title">{from.join(" ")} <span aria-label="becomes" className="px-1 text-ink-2">→</span> {to}</div>
    </li>
  );
  return (
    <>
      <ul className="mt-8 mb-0 grid list-none gap-x-10 p-0 md:grid-cols-3">
        {sheet("First mark", [SORT], [8, 1, 5], "1 5 8")}
        {sheet("Second mark", [DOUBLE], [3, 1, 4], "6 2 8")}
        {sheet("First mark, then second mark", [SORT, DOUBLE], [4, 1, 3], right ? "2 6 8" : "?")}
      </ul>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line-strong pt-5">
        <div role="group" aria-label="What do 4 1 3 become?" className="flex flex-wrap gap-2">
          {CHOICES.map((c, i) => <button key={i} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)} className="min-h-11 cursor-pointer rounded-control border border-line-strong bg-page px-5 font-sans text-lede tabular-nums text-ink [word-spacing:0.2em] hover:border-ink aria-pressed:border-ink">{c.join(" ")}</button>)}
        </div>
        <p role="status" className="m-0 text-lede">{picked === null ? "" : SAID[picked]}</p>
      </div>
    </>
  );
}

/** Twelve programs one learner wrote after seeing only examples. The one that does not work stays dark. */
export function Answers({ label }: { label: string }) {
  return (
    <div role="img" aria-label={label} className="mt-8 -mx-[0.6vw] flex flex-wrap gap-x-[clamp(1rem,3vw,3rem)] gap-y-1">
      {ANSWERS.map((program, i) => <div key={i} className="flex">{[...program].map((g, j) => <Mark key={j} bits={cellOf(g)} pale={i !== FAILED} className="w-[clamp(min(2.4rem,16vw),5.4vw,5rem)]" />)}</div>)}
    </div>
  );
}
