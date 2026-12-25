"use client";

import { useEffect, useRef } from "react";
import type { Thing } from "@/lib/objects";
import { Carving } from "./Plate";

const N = 60, MID = 30;

/** The ball turns in the hand: sixty photographs of it, one and a half degrees apart, drawn in place of the still. */
export default function Turn({ of }: { of: Thing }) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = root.current!, c = canvas.current!, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const ctx = c.getContext("2d")!, frames: (ImageBitmap | undefined)[] = [];
    let at = MID, to = MID, shown = -1, raf = 0, held: { x: number; from: number } | null = null, gone = false, seen = true, ready = 0;
    const load = async (i: number) => {
      const r = await fetch(`/objects/turn/${i}.avif`);
      if (r.ok && !gone) { frames[i] = await createImageBitmap(await r.blob()); ready++; }
    };
    const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => Math.abs(a - MID) - Math.abs(b - MID));
    const fetchAll = () => Promise.all([0, 1, 2, 3].map(async () => { while (order.length && !gone) await load(order.shift()!).catch(() => {}); }));
    const clamp = (v: number) => Math.min(N - 1, Math.max(0, v));
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (!seen || !ready) return;
      if (!held && !still) to = MID + 21 * Math.sin(t / 5200);
      at += (to - at) * (held ? 0.35 : 0.06);
      const i = Math.round(clamp(at)), f = frames[i];
      if (!f || i === shown) return;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(f, 0, 0, c.width, c.height);
      shown = i;
      el.dataset.turning = "";
    };
    const down = (e: PointerEvent) => { held = { x: e.clientX, from: at }; };
    const move = (e: PointerEvent) => { if (held) to = clamp(held.from + (e.clientX - held.x) / 7); };
    const up = () => { held = null; };
    const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    eye.observe(el);
    const start = setTimeout(fetchAll, 1200);
    raf = requestAnimationFrame(draw);
    const page = el.closest<HTMLElement>(".plate")!;
    page.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    return () => {
      gone = true; clearTimeout(start); cancelAnimationFrame(raf); eye.disconnect();
      page.removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      frames.forEach((f) => f?.close());
    };
  }, []);
  return <div ref={root} className="turn"><Carving of={of} first /><canvas ref={canvas} width={900} height={900} aria-hidden="true" /></div>;
}
