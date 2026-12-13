"use client";

import { useEffect, useRef } from "react";
import type { History } from "@/lib/world-run";
import { colors } from "@/lib/tokens";

type Props = { frames: History; time: number };
const turn = Math.PI * 2;

// Each of the 80 positions has a fixed angle. Draw reproductive links
// outwards in time. Follow surviving branches backwards from the rim.
function draw(canvas: HTMLCanvasElement, { frames, time }: Props) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas.getBoundingClientRect();
  if (!w || !h) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * scale)) canvas.width = Math.round(w * scale);
  if (canvas.height !== Math.round(h * scale)) canvas.height = Math.round(h * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const theme = document.documentElement.dataset.theme === "light" ? colors.light : colors.dark;
  const ink = theme["text-primary"];
  const pigments = [theme["accent-text"], theme["syntax-string"]];
  const mobile = w < 700;
  const cx = [w * 0.25, w * 0.75];
  const cy = h / 2;
  const radius = Math.min(w * 0.225, h * 0.445);
  const count = frames[time].world.a.length;
  const steps = 48;
  const base = Math.max(0, time - steps);
  const depth = (i: number) => radius * (1 - 0.72 * (time - i) / steps);
  const theta = (i: number) => turn * (i / count - 0.25);
  const point = (side: number, i: number, r: number) => [
    cx[side] + r * Math.cos(theta(i)), cy + r * Math.sin(theta(i)),
  ] as const;
  const dot = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, turn);
    ctx.fill();
  };

  // Coordinate grid. Subtle angular ticks line up with the agents at the edge.
  ctx.fillStyle = theme["text-tertiary"];
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  for (let i = w % 20 / 2; i < w; i += 20) {
    for (let j = h % 20 / 2; j < h; j += 20) ctx.rect(i, j, 1, 1);
  }
  ctx.fill();
  for (const side of [0, 1]) {
    const x = cx[side];
    ctx.strokeStyle = pigments[side];
    ctx.lineWidth = 0.8;
    for (let i = 0; i <= 4; i++) {
      ctx.globalAlpha = (i === 4 || !i) ? 0.36 : 0.13;
      ctx.beginPath();
      ctx.arc(x, cy, radius * (0.28 + i * 0.18), 0, turn);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      ctx.moveTo(...point(side, i, radius * 1.055));
      ctx.lineTo(...point(side, i, radius * (i % 5 ? 1.067 : 1.098)));
    }
    ctx.stroke();
  }

  // A bright strand means at least one descendant lives at the selected time.
  // All other lines also represent actual births, including failed mutations.
  let surviving = [new Set<number>(), new Set<number>()];
  const migrants: { from: readonly number[]; to: readonly number[]; side: number }[] = [];
  for (let g = time; g > base; g--) {
    const previous = [new Set<number>(), new Set<number>()];
    const ring = frames[g].world;
    const age = (g - time + steps) / steps;
    for (const side of [0, 1]) {
      const agents = side === 0 ? ring.a : ring.b;
      const from = depth(g - 1), to = depth(g);
      for (let i = 0; i < count; i++) {
        const { parent, mutated, migrant } = agents[i];
        const live = g === time || surviving[side].has(i);
        const origin = migrant ? 1 - side : side;
        if (live) previous[origin].add(parent);
        const start = point(origin, parent, from);
        const end = point(side, i, to);
        if (migrant) {
          migrants.push({ from: start, to: end, side });
          continue;
        }
        ctx.strokeStyle = pigments[side];
        ctx.globalAlpha = live ? 0.65 + age * 0.32 : 0.10 + age * 0.14;
        ctx.lineWidth = (live ? 1.1 : 0.65) * (mobile ? 0.7 : 1);
        ctx.beginPath();
        ctx.moveTo(...start);
        // Controls stay on the same two rays. Wraparound births take the short route.
        const delta = ((i - parent + count * 1.5) % count) - count / 2;
        const mid = theta(parent + delta * 0.5);
        const bulge = (from + to) / (2 * Math.cos(delta * Math.PI / count));
        ctx.quadraticCurveTo(cx[side] + bulge * Math.cos(mid), cy + bulge * Math.sin(mid), ...end);
        ctx.stroke();
        if (mutated || g === time) {
          ctx.fillStyle = mutated ? ink : pigments[side];
          ctx.globalAlpha = g === time ? 1 : 0.35 + 0.58 * age;
          dot(end[0], end[1], (g === time ? 1.65 : 0.92) * (mobile ? 0.62 : 1));
        }
      }
    }
    surviving = previous;
  }
  for (const { from, to, side } of migrants) {
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = mobile ? 0.45 : 0.8;
    ctx.strokeStyle = pigments[1 - side];
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    const y = cy + ((from[1] + to[1]) / 2 - cy) * 0.58 + (side ? -1 : 1) * radius * 0.48;
    ctx.bezierCurveTo(w * 0.5, y, w * 0.5, y, to[0], to[1]);
    ctx.stroke();
  }
  // Show each current sender's north signal as a bar of one to four units.
  for (const side of [0, 1]) {
    const agents = side ? frames[time].world.b : frames[time].world.a;
    ctx.strokeStyle = pigments[side];
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = Math.min(3, radius / 38);
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      ctx.moveTo(...point(side, i, radius * 1.01));
      ctx.lineTo(...point(side, i, radius * (1.01 + (agents[i].send[0] + 1) * 0.009)));
    }
    ctx.stroke();
  }
}

export default function Lineages(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const paint = () => draw(canvas, props);
    const resize = new ResizeObserver(paint);
    const theme = new MutationObserver(paint);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    resize.observe(canvas);
    return () => { resize.disconnect(); theme.disconnect(); };
  }, [props.frames, props.time]);
  return (
    <div className="relative h-[min(50vw,27rem)] min-h-36 w-full sm:h-[min(43vw,27rem)]">
      <canvas ref={ref} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      {["A", "B"].map((name, i) => <span key={name}
        className={"pointer-events-none absolute top-1/2 grid aspect-square w-[min(10vw,6rem)] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-terminal font-mono text-body sm:text-subhead " +
          (i === 0 ? "left-1/4 text-brand-text" : "left-3/4 text-(--syntax-string)")}>{name}</span>)}
    </div>
  );
}
