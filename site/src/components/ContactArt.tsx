"use client";

import { useEffect, useRef } from "react";

// The shells are an illustration. Only the two paths inside them encode
// measured directions. The receiver can even double back on its first step.
function shell(ctx: CanvasRenderingContext2D, x: number, flip: number, tone: string, phase: number) {
  ctx.save();
  ctx.translate(x, 126);
  ctx.scale(flip, 1);
  ctx.fillStyle = ctx.strokeStyle = tone;
  const turn = 2 * Math.PI;
  const { sin, cos } = Math;
  for (let i = 0; i < 92; i++) {
    const a = i * turn / 92;
    ctx.beginPath();
    for (let j = 0; j <= 170; j++) {
      const t = j * turn / 170;
      const w = t * 3 + phase + flip * 0.8;
      const r = 83 + 17 * cos(a + w) + 8 * sin(w + a * 2) + 5 * cos(t * 5 - phase);
      const u = t + 0.19 * sin(a + t * 2 + phase);
      const px = r * cos(u);
      const py = r * sin(u);
      ctx.lineTo(px, py);
      if (j % 3 === 0) {
        ctx.globalAlpha = 0.34 + 0.31 * cos(w - a);
        ctx.fillRect(px, py, 1.45, 1.45);
      }
    }
    ctx.globalAlpha = 0.23 + 0.13 * cos(a * 3);
    ctx.lineWidth = 0.62;
    ctx.stroke();
  }
  ctx.restore();
}

function Route({ x, path, tone }: { x: number; path: number[]; tone: string }) {
  const points = [[0, 0]];
  for (const step of path) {
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][step];
    const [u, v] = points.at(-1)!;
    points.push([u + dx * 32, v + dy * 32]);
  }
  const mid = (k: number) => (Math.min(...points.map(p => p[k])) + Math.max(...points.map(p => p[k]))) / 2;
  const [endX, endY] = points[2];
  const back = endX === 0 && endY === 0;
  return (
    <g transform={`translate(${x-mid(0)} ${126-mid(1)})`} fill="none" stroke={tone} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      <g transform={back ? `rotate(${90 * path[0]})` : undefined}>
        <circle cx={back ? -7 : 0} r="4" fill={tone} />
        <path d={back ? "M-7 0 V-25 Q-7 -32 0 -32 Q7 -32 7 -25 V0" : "M" + points.map(p => p.join(" ")).join(" L")} />
        <path transform={back ? "translate(7 0) rotate(180)" : `translate(${endX} ${endY}) rotate(${90 * path[1]})`} d="M-9 9 0 0 9 9" />
      </g>
    </g>
  );
}

export default function ContactArt({ path, seed, sent, received }: {
  path: number[]; seed: number; sent: number[]; received: number[];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const match = path[0] === 3 && path[1] === 0;
  const ink = "var(--accent-text)";
  const tone = match ? ink : "var(--state-warning)";
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    function draw() {
      const palette = getComputedStyle(el);
      const teal = palette.color;
      ctx!.setTransform(2, 0, 0, 2, 0, 0);
      ctx!.clearRect(0, 0, 600, 252);
      shell(ctx!, 150, 1, teal, seed);
      shell(ctx!, 450, -1, match ? teal : palette.borderTopColor, seed + (match ? 0 : 1.1));
    }
    draw();
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => theme.disconnect();
  }, [match, seed]);
  return (
    <div aria-hidden="true" className="relative aspect-[600/252]">
      <canvas ref={canvas} width="1200" height="504" className="absolute inset-0 size-full border-warn text-brand-text" />
      <svg className="absolute inset-0 size-full" viewBox="0 0 600 252" fill="none">
        <Route x={150} path={[3, 0]} tone={ink} />
        <Route x={450} path={path} tone={tone} />
        {sent.map((s, i) => {
          const y = 112 + 28 * i;
          const points = (n: number) => Array.from({ length: 89 }, (_, j) => {
            const t = j / 88;
            return (212 + 176*t) + "," + (y + 10*Math.sin(Math.PI*t)**2*Math.sin(2*Math.PI*t*(n+1)));
          }).join(" ");
          return <g key={i}>
            <polyline points={points(s)} stroke={ink} strokeWidth="1.7" clipPath="inset(0 50% 0 0)" />
            <polyline points={points(received[i])} stroke={tone} strokeWidth="1.7" clipPath="inset(0 0 0 50%)" />
            <circle cy={y} cx="300" r="3" fill={tone} />
            <circle r="3.5" fill="currentColor" className="motion-reduce:hidden" opacity="0">
              <animate attributeName="opacity" values="0;1;1;0" dur="1.2s" begin={i * .42 + "s"} repeatCount="2" />
              <animateMotion dur="1.2s" begin={i * .42 + "s"} repeatCount="2" path={"M"+points(s).split(" ").slice(0,44).join(" L")+" L"+points(received[i]).split(" ").slice(44).join(" L")} />
            </circle>
          </g>;
        })}
      </svg>
    </div>
  );
}
