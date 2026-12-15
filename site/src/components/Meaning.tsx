"use client";

import { useEffect, useRef, useState } from "react";
import { colors } from "@/lib/tokens";
import Glyph from "./ui/Glyph";

const axes = [["Quiet", "Turbulent"], ["Compact", "Spreading"], ["Ordered", "Scattered"], ["Cool", "Warm"]];
const control = "min-h-11 min-w-0 max-w-full cursor-pointer rounded-control border border-line-strong bg-transparent px-3 py-2 font-sans text-small font-medium text-ink hover:bg-hover disabled:cursor-default disabled:text-ink-3 aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-on-brand";
type Round = { weights: number[][]; skip: number; count: number; last: string };
const initial = (): Round => ({ weights: axes.map(() => Array(5).fill(0.2)), skip: 0, count: 0, last: "" });
const mean = (row: number[]) => row.reduce((sum, p, i) => sum + p * i, 0);

// Choose a split close to half of the remaining probability. Odd sums prevent ties
// for a teacher with an integer target. The target never enters question selection.
function ask({ weights, count, skip }: Round) {
  const guess = weights.map(mean);
  const pairs = weights.flatMap((row, axis) => {
    const candidates = [];
    for (let a = 0; a < 4; a++) {
      for (let b = a + 1; b < 5; b += 2) {
        const left = row.slice(0, (a + b + 1) / 2).reduce((s, p) => s + p, 0);
        candidates.push({ axis, a, b, imbalance: Math.abs(left - 0.5) });
      }
    }
    return candidates;
  });
  pairs.sort((x, y) => x.imbalance - y.imbalance || y.b - y.a - (x.b - x.a));
  const { axis, a, b } = pairs[skip % pairs.length];
  const options = (count + skip) % 2 ? [b, a] : [a, b];
  return { guess, axis, pair: options.map(v => guess.map((x, i) => i === axis ? v : x)) };
}

function learn(round: Round, choice: number, exact: boolean): Round {
  const { axis, pair } = ask(round);
  const values = round.weights[axis].map((p, i) => {
    const delta = (i - pair[choice][axis]) ** 2 - (i - pair[1 - choice][axis]) ** 2;
    // The simulated teacher is deterministic. For people, retain some uncertainty
    // and mix in a small uniform prior so earlier answers can be revised.
    return exact ? (delta < 0 ? p : 0) : (0.96 * p + 0.008) / (1 + Math.exp(2.2 * delta));
  });
  const total = values.reduce((s, v) => s + v, 0);
  const weights = round.weights.slice();
  weights[axis] = values.map(v => v / total);
  return { weights, skip: 0, count: round.count + 1, last: choice ? "B" : "A" };
}

// Keep the particles identical between images so only the selected axis changes.
function Picture({ values }: { values: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [motion, spread, scatter, warmth] = values;
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    let seed = 657;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    ctx.fillStyle = colors.dark["surface-terminal"];
    ctx.fillRect(0, 0, 900, 545);
    ctx.save();
    ctx.translate(450, 272);
    ctx.rotate(-0.29);
    ctx.globalCompositeOperation = "lighter";
    const palette = Array.from({ length: 72 }, (_, i) => `hsl(${157 - 39 * warmth + i} 78% 62%)`);
    for (let i = 0; i < 12800; i++) {
      const t = random() * Math.PI * 2, z = random() - 0.5, k = (i % 11) / 11;
      const h = 2 * t + k * 0.95 + 0.06 * z;
      const ripple = 1 + (0.01 + 0.037 * motion) * Math.sin(5 * t + k * 0.59);
      const noise = (0.06 + scatter * 0.45) * z * z * 130;
      const radius = 80 + 32 * spread + (25 + 27 * motion) * (0.47 + 0.3 * Math.cos(t * 3)) * Math.cos(h * 3 + k * 0.45 + z * 0.68);
      const x = radius * ripple * Math.cos(t) * 1.16 + (random() - 0.5) * noise;
      const y = radius * ripple * Math.sin(t) * 0.67 + Math.sin(h * 3 + z * 0.66) * (20 + motion * 13) + (random() - 0.5) * noise;
      ctx.fillStyle = palette[Math.round(35 + 35 * Math.cos(h + 0.4))];
      ctx.globalAlpha = 0.14 + 0.5 * random();
      const size = 0.7 + random() * 1.7;
      ctx.fillRect(x, y, size, size);
    }
    ctx.restore();
  }, [motion, spread, scatter, warmth]);
  return (
    <canvas ref={ref} width={900} height={545} role="img" className="block h-auto w-full rounded-control"
      aria-label={axes.map(([low, high], i) => `${low} to ${high}, ${Math.round(values[i]) + 1} of 5`).join(". ")} />
  );
}

function Experiment({ open }: { open: boolean }) {
  const [round, setRound] = useState(initial);
  const [history, setHistory] = useState<Round[]>([]);
  const [target, setTarget] = useState<number[] | null>(null);
  const [paused, setPaused] = useState(false);
  const agent = target !== null;
  const { guess, axis, pair } = ask(round);
  const settled = round.weights.filter(row => row.includes(1)).length;
  const done = agent && settled === axes.length;

  function restart(auto: boolean) {
    setTarget(auto ? axes.map(() => Math.floor(Math.random() * 5)) : null);
    setRound(initial());
    setHistory([]);
    setPaused(false);
  }

  useEffect(() => {
    if (!open || !target || paused || done) return;
    const timer = window.setTimeout(() => {
      if (document.hidden) { setPaused(true); return; }
      const { axis, pair } = ask(round);
      const distance = (i: number) => Math.abs(pair[i][axis] - target[axis]);
      setRound(learn(round, distance(0) < distance(1) ? 0 : 1, true));
    }, 1500);
    return () => clearTimeout(timer);
  }, [open, target, paused, done, round]);

  return (
    <div className="pb-6">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Who teaches?">
        <button type="button" className={control} aria-pressed={!agent} onClick={() => agent && restart(false)}>You teach</button>
        <button type="button" className={control} aria-pressed={agent} onClick={() => !agent && restart(true)}>Two agents</button>
      </div>
      <p className="my-4 max-w-(--span-8) text-body text-ink-2">
        {agent ? "The teacher picks the image closer to its secret target. The learner gets just A or B."
          : "Picture a shape or a feeling. Pick the closer image. The learner sees only your choices."}
      </p>
      <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-8">
        <div className="min-w-0">
          <div className="grid grid-cols-2 gap-2 sm:gap-4">
            {done ? [guess, target].map((values, i) => (
              <div key={i} className="min-w-0 text-small text-ink-2">
                <Picture values={values} />
                <span className="mt-2 block">{i ? "Teacher’s target" : "Final guess"}</span>
              </div>
            )) : pair.map((values, i) => (
              <button key={i} type="button" disabled={agent}
                className="min-h-11 min-w-0 cursor-pointer rounded-card border border-line-strong bg-raised p-1 font-sans text-small text-ink enabled:hover:border-brand disabled:cursor-default"
                onClick={() => { setHistory([...history.slice(-79), round]); setRound(learn(round, i, false)); }}>
                <Picture values={values} />
                <span className="block py-2 font-mono text-brand-text">{i ? "B" : "A"}</span>
              </button>
            ))}
          </div>
          <div className="my-3 flex flex-wrap items-center gap-2">
            {agent ? !done && (
              <button type="button" className={control} onClick={() => setPaused(!paused)}>{paused ? "Resume" : "Pause"}</button>
            ) : <>
              <button type="button" className={control} onClick={() => setRound({ ...round, skip: round.skip + 1 })}>Another pair</button>
              <button type="button" className={control} disabled={!history.length} onClick={() => {
                setRound(history[history.length - 1]);
                setHistory(history.slice(0, -1));
              }}>Undo</button>
            </>}
            <button type="button" className={control} onClick={() => restart(agent)}>Start over</button>
          </div>
          <p role="status" className="m-0 text-small text-ink-2">
            {round.count} {round.count === 1 ? "choice" : "choices"}
            {round.last && ` · ${agent ? "Teacher" : "You"} chose ${round.last}`}
            {agent && ` · ${settled}/4 settings recovered`}
            {!done && ` · Comparing ${axes[axis][0].toLowerCase()} to ${axes[axis][1].toLowerCase()}`}
          </p>
        </div>
        <div className="min-w-0">
          {!done && <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-4">
            <div className="min-w-0 text-small text-ink-2">
              <Picture values={guess} />
              <span className="mt-2 block">Current guess</span>
            </div>
            {target && <div className="min-w-0 text-small text-ink-2">
              <Picture values={target} />
              <span className="mt-2 block">Teacher’s target</span>
            </div>}
          </div>}
          <p className="m-0 text-small text-ink-2">Brighter bars show more likely settings.</p>
          {axes.map(([low, high], i) => (
            <div key={low} className="mt-3 text-small">
              <div className="flex flex-wrap justify-between gap-x-2"><span>{low}</span><span>{high}</span></div>
              <div className="mt-1 flex gap-1" role="img" aria-label={round.weights[i].map(p => Math.round(p * 100) + "%").join(", ")}>
                {round.weights[i].map((p, j) => <span key={j} className="h-2 flex-1 rounded-tag bg-brand-text" style={{ opacity: 0.12 + 0.88 * p }} />)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-5 mb-0 max-w-(--span-8) text-small text-ink-2">
        Four traits with five settings each give 625 possible targets. The learner changes one trait per pair.
        {agent ? " Both agents use the same scale, so each answer rules out some settings."
          : " Your recent choices carry more weight, so you can change your mind."}
        {" "}The learner can only estimate these four traits. Everything runs in this tab.
      </p>
    </div>
  );
}

export default function Meaning() {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    const reveal = () => {
      const panel = document.querySelector<HTMLDetailsElement>("#meaning");
      if (location.hash === "#meaning" && panel) panel.open = true;
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);
  return (
    <details id="meaning" className="group mt-8 min-w-0 border-y border-line [overflow-wrap:anywhere]"
      onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-4 text-lede font-medium [&::-webkit-details-marker]:hidden">
        Can you teach an idea without words?
        <Glyph name="expand" size="md" className="text-ink-2 group-open:rotate-180" />
      </summary>
      {open !== null && <Experiment open={open} />}
    </details>
  );
}
