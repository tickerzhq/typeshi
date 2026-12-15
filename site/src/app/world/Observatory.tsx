"use client";

import { useEffect, useMemo, useState } from "react";
import { PauseIcon } from "@phosphor-icons/react/dist/ssr/Pause";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowsLeftRight";
import Glyph from "@/components/ui/Glyph";
import { relayProof, relaySource } from "@/lib/ecology-export";
import { END, historyFor, original, readRun, runPath, type Setup } from "@/lib/world-run";
import { type World } from "@/lib/ecology";
import Lineages from "./Lineages";

const primary = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control border-0 bg-brand px-5 py-2 text-small font-medium text-on-brand hover:bg-brand-hover";
const secondary = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control border border-line-strong bg-transparent px-4 py-2 text-small font-medium text-ink no-underline hover:bg-hover";
const plain = "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-control border-0 bg-transparent px-2 text-small text-ink-2 no-underline hover:text-ink";
const per = (x: number) => (x * 100).toFixed(1) + "%";
const points = (x: number) => (x > 0 ? "+" : "") + (x * 100).toFixed(1);
const signals = ["○", "△", "□", "◇"];
const arrows = ["↑", "→", "↓", "←"];
const directions = ["North", "East", "South", "West"];
const file = (text: string) => "data:text/plain;charset=utf-8," + encodeURIComponent(text);

function Pair({ world, stop }: { world: World; stop: () => void }) {
  const [index, choose] = useState(0);
  const [reverse, flip] = useState(false);
  const a = world.a[index], b = world.b[index];
  const [sender, receiver] = reverse ? [b, a] : [a, b];
  return (
    <div className="col-span-full min-w-0 md:col-span-4 lg:col-span-6">
      <h2 className="m-0 text-subhead font-normal tracking-tight">Read an exchange</h2>
      <p className="mt-2 mb-4 max-w-[46ch] text-small text-ink-2">One agent sees the food. The other gets a two-bit signal. These four shapes show the bits.</p>
      <div className="flex flex-wrap items-center justify-between gap-x-4 border-y border-line">
        <button type="button" className={plain + " pl-0"} onClick={() => { stop(); flip(!reverse); }}>
          {reverse ? "B → A" : "A → B"} <ArrowsLeftRightIcon size={16} aria-hidden="true" />
        </button>
        <button type="button" className={plain + " pr-0"} onClick={() => { stop(); choose((index + 1) % world.a.length); }}>
          Pair {index + 1} of {world.a.length} <Glyph name="next" />
        </button>
      </div>
      <table aria-label="Food relay" className="w-full border-collapse text-left text-small">
        <thead><tr>{["Food", "Signal", "Answer", "Result"].map((title, i) =>
          <th key={title} scope="col" className={"py-2 font-normal text-ink-2 " + (i === 3 ? "text-right" : "")}>{title}</th>)}</tr></thead>
        <tbody>{sender.send.map((s, d) => {
          const answer = receiver.read[s];
          return <tr key={d} className="h-11 border-t border-line">
            <th scope="row" className="font-normal">{directions[d]}</th>
            <td><span className="mr-2 text-lede">{signals[s]}</span><code className="text-code text-ink-2">{s.toString(2).padStart(2, "0")}</code></td>
            <td>{directions[answer]}</td>
            <td className={"text-right " + (d === answer ? "text-brand-text" : "text-ink-2")}>{d === answer ? "Found" : "Missed"}</td>
          </tr>;
        })}</tbody>
      </table>
      <div className="flex flex-wrap items-center gap-x-4 border-t border-line pt-2">
        <a className={plain + " px-0"} href={file(relaySource(a, b))} download="relay.shi" onClick={stop}><Glyph name="code" /> Save .shi</a>
        <a className={plain + " px-0"} href={file(relayProof(a, b))} download="relay.lean" onClick={stop}><Glyph name="proof" /> Lean proof</a>
      </div>
      <p className="m-0 text-small text-ink-2">Lean can check this pair’s eight deliveries, four in each direction.</p>
    </div>
  );
}

function Guest({ world, active, change, pause }: { world: World; active: string; change: (code: string) => void; pause: () => void }) {
  const [draft, edit] = useState(active || "0123");
  const adoption = (ring: World["a"]) => ring.filter(a => a.send.join("") === active && a.send.every((s, i) => a.read[s] === i)).length;
  return (
    <div className="col-span-full min-w-0 md:col-span-4 lg:col-span-5 lg:col-start-8">
      <h2 className="m-0 text-subhead font-normal tracking-tight">Give them your own code</h2>
      <p className="mt-2 mb-4 max-w-[46ch] text-small text-ink-2">Tap a shape to change its meaning. Eight founders on each side will start with your code. Will their descendants keep it?</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {directions.map((label, i) =>
          <button key={i} className="flex min-h-16 min-w-0 cursor-pointer flex-col items-center gap-1 rounded-card border border-line-strong bg-sunk px-2 py-3 hover:bg-hover"
            type="button" aria-label={"Change " + label + ", signal " + draft[i]} onClick={() => {
              pause();
              const next = [...draft], j = next.indexOf(String((Number(next[i]) + 1) % 4));
              [next[i], next[j]] = [next[j], next[i]];
              edit(next.join(""));
            }}>
            <span aria-hidden="true" className="text-small text-ink-2">{arrows[i]} {label}</span>
            <span className="text-title leading-tight text-brand-text">{signals[Number(draft[i])]}</span>
          </button>)}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => change(draft)} className={secondary}><Glyph name="play" /> Start with my code</button>
        {active && <button type="button" onClick={() => change("")} className={plain}>Remove code</button>}
      </div>
      {active && <p className="mt-4 mb-0 text-small text-ink-2">
        At generation {world.generation}, <span className="text-brand-text">{adoption(world.a)} in A</span> and <span className="text-(--syntax-string)">{adoption(world.b)} in B</span> use
        the full code <span className="text-ink">{[...active].map(d => signals[Number(d)]).join(" ")}</span>. Matching tables can also evolve independently.
      </p>}
      <p className="mt-6 mb-0 text-small text-ink-2">People and agents can <a href="/lab/world.json">share a founding code</a> through a link. Anyone can replay it in their browser.</p>
    </div>
  );
}

export default function Observatory({ title, description, source }: {
  title: string; description: string; source: { href: string; label: string };
}) {
  const [setup, configure] = useState<Setup>(original);
  const { seed, contact, code } = setup;
  const [time, seek] = useState(48);
  const [play, run] = useState(false);
  const [fast, speed] = useState(false);
  const [share, setShare] = useState("");
  const [visible, show] = useState(true);
  const frames = useMemo(() => historyFor(setup), [setup]);
  const separate = useMemo(() => contact === null ? null : historyFor({ seed, code, contact: null }), [seed, code, contact]);
  const { world, score } = frames[time];
  const met = contact !== null && time > contact;
  const paused = !play || time >= END || !visible;
  useEffect(() => {
    const receive = () => {
      if (!location.search) {
        configure(original);
        seek(48);
        run(!matchMedia("(prefers-reduced-motion: reduce)").matches);
        return;
      }
      const { setup, generation } = readRun(location.search);
      configure(setup);
      seek(generation);
      run(false);
    };
    const watch = () => show(!document.hidden);
    receive();
    watch();
    document.addEventListener("visibilitychange", watch);
    window.addEventListener("popstate", receive);
    return () => { document.removeEventListener("visibilitychange", watch); window.removeEventListener("popstate", receive); };
  }, []);
  useEffect(() => {
    if (paused) return;
    const tick = setInterval(() => seek(t => Math.min(END, t + 1)), fast ? 90 : 480);
    return () => clearInterval(tick);
  }, [fast, paused]);
  useEffect(() => { setShare(""); }, [setup, time]);
  function jump(g: number) { run(false); seek(g); }
  function reset(next: Setup) {
    configure(next);
    seek(0);
    run(true);
    speed(true);
  }
  function meet() {
    const at = time === END ? 120 : time;
    configure({ ...setup, contact: at });
    seek(time === END ? END : at + 1);
    run(time !== END);
  }
  const asLink = runPath(setup, time);
  async function copy() {
    run(false);
    const url = new URL(asLink, location.origin).href;
    try { await navigator.clipboard.writeText(url); setShare("Copied"); }
    catch { setShare(url); }
  }
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 id="world-title" className="m-0 text-heading font-[300] leading-[1.04] tracking-[-0.045em]">{title}</h1>
          <p className="mt-3 mb-0 max-w-[51ch] text-lede leading-snug text-ink-2">{description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className={primary} type="button" onClick={contact === null ? meet : () => { run(false); configure({ ...setup, contact: null }); }}>
            <ArrowsLeftRightIcon size={18} aria-hidden="true" /> {contact === null ? (time === END ? "Meet at 120" : "Make contact") : "Undo contact"}
          </button>
          <button className={secondary} type="button" onClick={() => reset({ seed: seed % 99999999 + 1, contact: null, code })}>
            <Glyph name="shuffle" /> New world
          </button>
        </div>
      </div>
      <div className="mt-6 overflow-hidden rounded-card border border-line-strong bg-terminal sm:mt-8" data-generation={time}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 px-3 pt-3 font-mono text-label text-ink-2 sm:px-6 sm:pt-4 sm:text-code">
          <span className="inline-flex items-center gap-2"><span className={"size-1.5 rounded-full " + (paused ? "bg-ink-2" : "bg-brand")} />
            {time === END ? "Complete" : paused ? "Paused" : "Running locally"} · World {seed}</span>
          <span>Generation {time}</span>
        </div>
        <Lineages frames={frames} time={time} />
        <div className="mx-auto grid sm:w-3/4 grid-cols-3 items-start gap-x-1 px-2 pt-1 pb-4 text-center sm:pb-6">
          {(["a", "cross", "b"] as const).map((key, i) => (
            <div className="min-w-0" key={key}>
              <div className="text-label text-ink-2 sm:text-small">{["Within A", "Between groups", "Within B"][i]}</div>
              <div className={"mt-1 text-[length:min(5.85vw,var(--step-title))] leading-tight tracking-tight tabular-nums " +
                ["text-brand-text", "text-ink", "text-(--syntax-string)"][i]}>{per(score[key])}</div>
              {met && separate && <div className="mt-1 font-mono text-label text-ink-2 sm:text-code">{points(score[key] - separate[time].score[key])} pts</div>}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 border-t border-line bg-raised px-3 py-2 sm:gap-x-4 sm:px-5">
          <button type="button" className={plain + " text-ink"} aria-label={time === END ? "Replay" : paused ? "Play" : "Pause"}
            onClick={() => { if (time === END) seek(0); run(paused); }}>
            {time === END ? <Glyph name="reset" size="md" /> : paused ? <Glyph name="play" size="md" fill /> : <PauseIcon aria-hidden="true" size={20} weight="fill" />}
          </button>
          <button type="button" className={plain + " font-mono"} aria-label={fast ? "5× playback speed" : "1× playback speed"} aria-pressed={fast}
            onClick={() => speed(!fast)}>{fast ? "5×" : "1×"}</button>
          <input type="range" aria-label="Generation" min="0" max={END} value={time} onChange={e => jump(Number(e.target.value))}
            className="m-0 h-11 w-12 min-w-12 flex-1 cursor-pointer accent-brand" />
          <button type="button" aria-label={share === "Copied" ? "Copied replay link" : "Share replay link"} className={plain} onClick={copy}>
            <Glyph name={share === "Copied" ? "done" : "link"} size="md" /><span aria-live="polite" className="hidden sm:inline">{share === "Copied" ? "Copied" : "Share"}</span>
          </button>
        </div>
        {share && share !== "Copied" && <p className="m-0 bg-raised px-4 pb-4 text-small"><a href={share}>{share}</a></p>}
      </div>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-6 text-small text-ink-2">
        <p className="my-2 max-w-[76ch]" role="status">{met ?
          "Half of each group moved after generation " + contact + ". Changes are measured against the same world kept apart." :
          contact !== null ? "Half of each group will move after generation " + contact + "." :
          "Each circle traces 80 family lines. The scores show how often a signal leads another agent to food."}</p>
        <a href="#world-results" className="inline-flex min-h-11 items-center gap-2 text-ink-2 no-underline hover:underline">Compare 128 worlds <Glyph name="next" /></a>
      </div>
      <details className="mt-1 text-small text-ink-2">
        <summary className="min-h-11 cursor-pointer py-3 text-ink">How does this world work?</summary>
        <div className="grid max-w-[72rem] gap-x-10 sm:grid-cols-2">
          <div>
            <p>Each agent has two inherited tables. One picks a signal for each food direction. The other decides where to go for each signal. The founders start with random tables unless you add your own code.</p>
            <p>Each agent plays 12 neighbors in both roles. Children copy the most successful of four local candidates. Each child has a 12% chance of changing one table entry. Contact swaps four blocks of ten positions per group in place of one reproductive step.</p>
          </div>
          <div>
            <p>Read up to 48 generations from the center out. Bright strands lead to living descendants. Pale dots mark mutations. The lengths of the outer bars show which of four signals each agent sends for north.</p>
            <p>Every score tests every distinct pair in both roles across all four directions. Shuffling messages across directions gives {per(score.chance)} on average. The 240 generations are computed in your browser and replayed locally. <a href={source.href}>{source.label}</a></p>
          </div>
        </div>
      </details>
      <div className="mt-7 grid-page gap-y-10 border-t border-line pt-7 sm:mt-12 sm:pt-8">
        <Pair world={world} stop={() => run(false)} />
        <Guest key={code} world={world} active={code} pause={() => run(false)} change={code => reset({ seed, contact: null, code })} />
      </div>
    </>
  );
}
