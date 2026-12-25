"use client";

import { useEffect, useRef, useState } from "react";
import { STROKES, strokePath } from "@/lib/marks";

const PATHS = STROKES.map(strokePath);

/** A place on the clay for one mark. The drawing inside shows only where the clay cannot. */
export function Mark({ bits, pale = false, className = "" }: { bits: number; pale?: boolean; className?: string }) {
  return (
    <span data-bits={bits} data-pale={pale} aria-hidden="true" className={`block aspect-square ${className}`}>
      <svg viewBox="-1.25 -1.25 2.5 2.5" className="hidden size-full fill-current in-data-flat:block">
        {PATHS.map((d, i) => ((bits >> i) & 1 ? <path key={i} d={d} /> : null))}
      </svg>
    </span>
  );
}

/** A page made of clay. Its lamp follows the pointer, or drifts where there is none. */
export function ClayWall({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [flat, setFlat] = useState(false);
  useEffect(() => {
    const page = root.current!, el = canvas.current!;
    let stop = false, cleanup = () => {};
    import("@/components/clay").then(({ light }) => {
      if (stop) return;
      try { cleanup = light(page, el, false, () => setFlat(true)); } catch { setFlat(true); }
    });
    return () => { stop = true; cleanup(); };
  }, []);
  return (
    <div ref={root} data-clay data-flat={flat || undefined} className="relative bg-page text-ink [color-scheme:dark]">
      <div aria-hidden="true" className="pointer-events-none sticky top-14 z-0 -mb-[calc(100svh_-_56px)] h-[calc(100svh_-_56px)] sm:top-16 sm:-mb-[calc(100svh_-_64px)] sm:h-[calc(100svh_-_64px)]">
        {flat ? null : <canvas ref={canvas} className="block size-full opacity-0 transition-opacity duration-700 data-ready:opacity-100" />}
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
