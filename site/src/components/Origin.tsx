"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Cell, Tablet, View } from "@/components/clay";
import { ANSWERS, cellOf, DOUBLE, FAILED, SORT, STROKES, strokePath } from "@/lib/marks";
import { decode, encode, TEST, train } from "@/lib/signals";

const ROUNDS = 5;
const PATHS = STROKES.map(strokePath);

// One tablet, three pages of writing that share its face: 64 messages, two large marks, twelve programs.
const GRID: Cell[] = Array.from({ length: 64 }, (_, i) => ({ x: ((i % 8) - 3.5) * 0.227, y: (3.5 - Math.floor(i / 8)) * 0.292, size: 0.098 }));
const LARGE: Cell[] = [{ x: 0, y: 0.56, size: 0.4 }, { x: 0, y: -0.56, size: 0.4 }];
const ROWS: Cell[] = Array.from({ length: 60 }, (_, i) => ({ x: ((i % 5) - 1.5) * 0.42, y: (5.5 - Math.floor(i / 5)) * 0.196, size: 0.09 }));
const CELLS = [...GRID, ...LARGE, ...ROWS];

type Net = ReturnType<typeof train>;
type World = { round: number; rounds: Net[]; stranger: Net; turn: number; solved: boolean; setSolved: (v: boolean) => void };
const Context = createContext<World | null>(null);
const useWorld = () => useContext(Context)!;
const understood = (sender: Net, listener: Net) => TEST.map(w => decode(listener.receiver, encode(sender.sender, w)) === w);

const wide: View[] = [
  { x: 0.5, y: -0.06, scale: 1.5, tilt: -0.42, turn: -0.44, roll: 0.12, light: [-0.95, 0.62, 0.3] },
  { x: 0.44, y: 0, scale: 1.24, tilt: -0.1, turn: -0.2, roll: 0.02, light: [-0.8, 0.8, 0.42] },
  { x: 0.44, y: -0.1, scale: 1.72, tilt: -0.5, turn: 0.3, roll: -0.14, light: [0.95, 0.4, 0.2] },
  { x: 0.44, y: 0, scale: 1.2, tilt: -0.12, turn: -0.26, roll: 0.03, light: [-0.7, 0.9, 0.36] },
  { x: 0.44, y: 0, scale: 1.26, tilt: -0.08, turn: -0.16, roll: -0.02, light: [-0.95, 0.35, 0.34] },
  { x: 0.5, y: -0.1, scale: 1.7, tilt: -0.72, turn: -0.72, roll: 0.36, light: [-0.9, 0.9, 0.1] },
];
const narrow: View[] = [
  { x: 0.12, y: 0.5, scale: 0.78, tilt: -0.4, turn: -0.36, roll: 0.14, light: [-0.95, 0.62, 0.3] },
  { x: 0, y: 0.45, scale: 0.7, tilt: -0.12, turn: -0.14, roll: 0.02, light: [-0.8, 0.8, 0.42] },
  { x: 0.06, y: 0.6, scale: 0.62, tilt: -0.46, turn: 0.28, roll: -0.12, light: [0.95, 0.4, 0.2] },
  { x: 0, y: 0.6, scale: 0.5, tilt: -0.12, turn: -0.2, roll: 0.03, light: [-0.7, 0.9, 0.36] },
  { x: 0, y: 0.46, scale: 0.7, tilt: -0.08, turn: -0.12, roll: -0.02, light: [-0.95, 0.35, 0.34] },
  { x: 0.16, y: 0.42, scale: 0.92, tilt: -0.7, turn: -0.66, roll: 0.34, light: [-0.9, 0.9, 0.1] },
];

function between(views: View[], at: number): View {
  const i = Math.min(views.length - 1, Math.floor(at)), a = views[i], b = views[Math.min(views.length - 1, i + 1)], t = at - i, e = t * t * (3 - 2 * t);
  const m = (p: number, q: number) => p + (q - p) * e;
  return { x: m(a.x, b.x), y: m(a.y, b.y), scale: m(a.scale, b.scale), tilt: m(a.tilt, b.tilt), turn: m(a.turn, b.turn), roll: m(a.roll, b.roll), light: [0, 1, 2].map(k => m(a.light[k], b.light[k])) as View["light"] };
}

/** What the tablet should say in each scene. */
function write(tablet: Tablet, scene: number, world: World, first: boolean) {
  const { rounds, round, stranger, solved } = world, net = rounds[scene === 0 ? 0 : scene === 1 ? round : ROUNDS];
  const heard = scene === 1 ? understood(net, net) : scene === 2 ? understood(net, stranger) : null;
  GRID.forEach((_, i) => tablet.set(i, scene < 3 || scene === 5 ? encode(net.sender, TEST[i]) : null, scene === 5 || !!heard?.[i], first ? 0.25 + i * 0.045 : scene === 2 ? i * 0.012 : (i % 8) * 0.02));
  LARGE.forEach((_, i) => tablet.set(64 + i, scene === 3 ? [SORT, DOUBLE][i] : null, solved, 0.25 + i * 0.35));
  ROWS.forEach((_, i) => {
    const row = Math.floor(i / 5), g = [...ANSWERS[row]][i % 5];
    tablet.set(66 + i, scene === 4 && g ? cellOf(g) : null, row !== FAILED, 0.2 + i * 0.03);
  });
}

export function OriginStage({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [seed, setSeed] = useState(1), [scene, setScene] = useState(0), [round, setRound] = useState(0), [turn, setTurn] = useState(0);
  const [solved, setSolved] = useState(false), [flat, setFlat] = useState(false);
  const live = useRef<{ tablet: Tablet; wake: () => void; first: boolean; still: boolean } | null>(null);

  // Two networks and a stranger, trained here. A new visit starts from new weights.
  const nets = useMemo(() => ({ rounds: Array.from({ length: ROUNDS + 1 }, (_, r) => train(seed, r)), stranger: train(seed + 50_000) }), [seed]);
  useEffect(() => {
    const asked = Number(new URLSearchParams(location.search).get("seed"));
    setSeed(Number.isInteger(asked) && asked > 0 && asked < 50_000 ? asked : 1 + Math.floor(Math.random() * 49_998));
  }, []);
  const world: World = { round, ...nets, turn, solved, setSolved };
  const now = useRef(world);
  now.current = world;

  useEffect(() => {
    if (scene !== 1 && scene !== 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setTurn(x => x + 1), 1700);
    return () => clearInterval(t);
  }, [scene]);

  useEffect(() => {
    const el = canvas.current!, page = root.current!, reduce = matchMedia("(prefers-reduced-motion: reduce)"), small = matchMedia("(max-width: 899px)");
    let stop = false, cleanup = () => {};
    const scenes = [...page.querySelectorAll<HTMLElement>("[data-scene]")];
    // 0 is the first scene held, 1 the second, and the fraction is the way between them.
    let at = 0;
    const read = () => {
      const h = innerHeight;
      at = scenes.slice(1).reduce((s, e) => s + Math.max(0, Math.min(1, 1 - e.getBoundingClientRect().top / h)), 0);
      setScene(Math.min(scenes.length - 1, Math.floor(at + 0.45)));
      const r = scenes[1].getBoundingClientRect(), p = -r.top / (r.height - h);
      setRound(Math.max(0, Math.min(ROUNDS, Math.floor(p * (ROUNDS + 1.5)))));
      live.current?.wake();
    };
    read();
    addEventListener("scroll", read, { passive: true });
    import("@/components/clay").then(({ Tablet }) => {
      if (stop) return;
      let tablet: Tablet;
      const phone = small.matches;
      try { tablet = new Tablet(el, CELLS, phone ? 90 : 150, Math.min(devicePixelRatio, phone ? 1.5 : 1.75)); } catch { setFlat(true); return; }
      let frame = 0, then = 0, eased = at, px = 0, py = 0, lx = 0, ly = 0, seen = true, slow = 0, count = 0;
      const size = () => { tablet.size(el.clientWidth, el.clientHeight); wake(); };
      const tick = (t: number) => {
        frame = 0;
        if (stop || !seen || document.hidden) return;
        const gap = t - then, dt = Math.min(0.05, gap / 1000 || 0.016), still = reduce.matches;
        then = t;
        // Too slow for this machine: draw fewer pixels rather than fewer frames.
        if (gap < 400 && ++count > 20 && gap > 28) { if (++slow > 24) { slow = 0; count = 0; tablet.slower(); tablet.size(el.clientWidth, el.clientHeight); } }
        const k = still ? 1 : 1 - Math.exp(-dt * 6);
        eased += (at - eased) * k; lx += (px - lx) * k; ly += (py - ly) * k;
        const moving = tablet.step(still ? Infinity : dt), v = between(small.matches ? narrow : wide, eased), sway = still ? 0 : Math.sin(t / 3400) * 0.018;
        tablet.draw({ ...v, tilt: v.tilt - ly * 0.05 + sway * 0.6, turn: v.turn + lx * 0.07 + sway, light: [v.light[0] + lx * 0.75, v.light[1] - ly * 0.6, v.light[2]] });
        el.dataset.ready = "";
        if (!still || moving) wake();
      };
      const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
      const point = (e: PointerEvent) => { if (e.pointerType === "touch" || reduce.matches) return; px = (e.clientX / innerWidth) * 2 - 1; py = (e.clientY / innerHeight) * 2 - 1; };
      const resized = new ResizeObserver(size), visible = new IntersectionObserver(([e]) => { seen = e.isIntersecting; then = performance.now(); if (seen) wake(); });
      const shown = () => { then = performance.now(); wake(); };
      const lost = (e: Event) => { e.preventDefault(); setFlat(true); };
      live.current = { tablet, wake, first: true, still: reduce.matches };
      write(tablet, Math.floor(at + 0.45), now.current, true);
      live.current.first = false;
      resized.observe(el); visible.observe(el);
      addEventListener("pointermove", point, { passive: true });
      document.addEventListener("visibilitychange", shown);
      el.addEventListener("webglcontextlost", lost);
      cleanup = () => {
        cancelAnimationFrame(frame); resized.disconnect(); visible.disconnect();
        removeEventListener("pointermove", point); document.removeEventListener("visibilitychange", shown);
        el.removeEventListener("webglcontextlost", lost);
        live.current = null; tablet.dispose();
      };
    });
    return () => { stop = true; removeEventListener("scroll", read); cleanup(); };
  }, []);

  useEffect(() => {
    if (!live.current) return;
    write(live.current.tablet, scene, now.current, scene === 0 && round === 0 && turn === 0);
    live.current.wake();
  }, [scene, round, nets, solved]); // eslint-disable-line react-hooks/exhaustive-deps

  const net = nets.rounds[scene === 1 ? round : ROUNDS];
  return (
    <Context.Provider value={world}>
      <div ref={root} data-origin className="relative bg-page text-ink [color-scheme:dark]">
        <div aria-hidden="true" className="sticky top-14 z-0 -mb-[calc(100svh_-_56px)] h-[calc(100svh_-_56px)] sm:top-16 sm:-mb-[calc(100svh_-_64px)] sm:h-[calc(100svh_-_64px)]">
          <canvas ref={canvas} className="block size-full opacity-0 transition-opacity duration-700 data-ready:opacity-100" />
          {flat ? <div className="absolute inset-x-0 top-6 mx-auto grid w-[min(80vw,22rem)] grid-cols-8 gap-2 md:left-auto md:right-[8vw] md:top-[16%]">{TEST.map(w => <Mark key={w} bits={encode(net.sender, w)} />)}</div> : null}
        </div>
        {children}
      </div>
    </Context.Provider>
  );
}

/** A mark drawn flat, from the same eight strokes the clay is pressed with. */
export function Mark({ bits, className = "" }: { bits: number; className?: string }) {
  return (
    <svg viewBox="-1.1 -1.1 2.2 2.2" className={`block w-full fill-current ${className}`} aria-hidden="true">
      {PATHS.map((d, i) => ((bits >> i) & 1 ? <path key={i} d={d} /> : null))}
    </svg>
  );
}

function Lights({ pattern }: { pattern: number }) {
  return (
    <svg viewBox="-1.1 -1.1 2.2 2.2" className="block w-full" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4 - Math.PI / 2, on = (pattern >> i) & 1;
        return <circle key={i} cx={0.78 * Math.cos(a)} cy={0.78 * Math.sin(a)} r={0.18} className={on ? "fill-current" : "fill-none stroke-current opacity-50"} strokeWidth={0.05} />;
      })}
    </svg>
  );
}

/** The heading turns with the first pattern that gets through. */
export function Turn({ before, after }: { before: string; after: string }) {
  const { rounds, round } = useWorld(), net = rounds[round];
  return <>{understood(net, net).some(Boolean) ? after : before}</>;
}

/** One message on its way, and how many of the 64 patterns the listener gets exactly right. None of the 64 were used to train. */
export function Exchange({ listener }: { listener: "partner" | "stranger" }) {
  const { rounds, round, stranger, turn } = useWorld();
  const net = rounds[listener === "partner" ? round : ROUNDS], ear = listener === "partner" ? net : stranger;
  const world = TEST[(turn * 7 + 3) % 64], bits = encode(net.sender, world), heard = decode(ear.receiver, bits), right = heard === world;
  const score = understood(net, ear).filter(Boolean).length;
  return (
    <div className="mt-6 md:mt-10">
      <div aria-hidden="true" className="flex items-end gap-6 text-label text-ink-2">
        <div className="w-14"><Lights pattern={world} /><div className="mt-2">Sees</div></div>
        <div className="w-14"><Mark bits={bits} /><div className="mt-2">Presses</div></div>
        <div className={`w-14 ${right ? "text-brand-text" : "text-error"}`}><Lights pattern={heard} /><div className="mt-2">Hears</div></div>
      </div>
      <p className="mt-6 mb-0 text-lede"><strong data-score={listener} className="text-heading font-light tabular-nums">{score}</strong> of 64 understood{listener === "partner" ? <span className="text-ink-2"> after {round} {round === 1 ? "round" : "rounds"}</span> : null}</p>
    </div>
  );
}

/** Eight identical ticks. Any rhythm in them is the listener's. */
export function Clock({ line }: { line: string }) {
  const [state, setState] = useState<"idle" | "on" | "done">("idle"), audio = useRef<AudioContext | null>(null);
  useEffect(() => () => { audio.current?.close(); }, []);
  const play = () => {
    const c = (audio.current ??= new AudioContext());
    c.resume();
    const buffer = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate), d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.sin((i / c.sampleRate) * 2 * Math.PI * 1900) * Math.exp(-i / (c.sampleRate * 0.004)) * 0.5;
    for (let k = 0; k < 8; k++) { const s = c.createBufferSource(); s.buffer = buffer; s.connect(c.destination); s.start(c.currentTime + 0.1 + k * 0.55); if (k === 7) s.onended = () => setState("done"); }
    setState("on");
  };
  return (
    <div className="mt-6 flex max-w-[34ch] flex-wrap items-center gap-x-4 gap-y-2">
      <button type="button" onClick={play} disabled={state === "on"} className="pointer-events-auto inline-flex min-h-11 cursor-pointer items-center rounded-control border border-line-strong bg-transparent px-5 text-body font-medium text-ink hover:bg-hover">{state === "on" ? "Listen" : "Hear the clock"}</button>
      <p className="m-0 text-body text-ink-2" role="status">{state === "done" ? "Eight identical sounds. The tock was you." : line}</p>
    </div>
  );
}

const CHOICES = [[1, 3, 4], [2, 6, 8], [8, 2, 6]];
const SAID = ["That is only the first mark.", "You read it. Nobody told you what either mark means.", "That is only the second mark."];
const row = (xs: number[]) => xs.join("  ");

/** Two marks from the language in bench/wordless, shown the way the learners saw them, then a program made of both. */
export function Puzzle() {
  const { solved, setSolved } = useWorld(), [picked, setPicked] = useState<number | null>(null);
  const example = (bits: number[], a: number[], b: React.ReactNode, name: string) => (
    <div className="grid grid-cols-[4.5rem_1fr] items-center gap-4 border-t border-line py-2">
      <div className="flex gap-1" role="img" aria-label={name}>{bits.map((x, i) => <div key={i} className="w-9"><Mark bits={x} /></div>)}</div>
      <div className="font-mono text-body whitespace-pre-wrap">{row(a)} <span className="text-ink-2">becomes</span> {b}</div>
    </div>
  );
  return (
    <div className="mt-5 md:mt-8">
      {example([SORT], [8, 1, 5], row([1, 5, 8]), "First mark")}
      {example([DOUBLE], [3, 5, 2], row([6, 10, 4]), "Second mark")}
      {example([SORT, DOUBLE], [4, 1, 3], "?", "First mark, then second mark")}
      <div role="group" aria-label="What does 4 1 3 become?" className="mt-3 flex flex-wrap gap-2">
        {CHOICES.map((c, i) => (
          <button key={i} type="button" aria-pressed={picked === i} onClick={() => { setPicked(i); setSolved(i === 1); }} className="pointer-events-auto min-h-11 cursor-pointer rounded-control border border-line-strong bg-page px-4 font-mono text-body whitespace-pre text-ink hover:bg-hover aria-pressed:border-ink">{row(c)}</button>
        ))}
      </div>
      <p role="status" className={`mt-3 mb-0 min-h-6 text-body ${solved ? "text-brand-text" : "text-ink-2"}`}>{picked === null ? "What does 4 1 3 become?" : SAID[picked]}</p>
    </div>
  );
}
