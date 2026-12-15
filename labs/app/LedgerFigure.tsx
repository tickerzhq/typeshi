"use client";
import {useEffect, useRef} from "react";
import type {Figure} from "./results";

// Drawn by default, so it reads without JavaScript. A figure still below the fold is armed (empty) on mount and
// draws when it enters view, the way exa.ai fills its bars as a section arrives. Reduced motion skips the arming.
export default function LedgerFigure({figure}: {figure: Figure}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.dataset.state = "armed";
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      requestAnimationFrame(() => (el.dataset.state = "drawn"));
      io.disconnect();
    }, {threshold: 0.4});
    io.observe(el);
    return () => io.disconnect();
  }, []);
  if (figure.kind === "ticks")
    return <div ref={ref} className="lab-fig lab-ticks" aria-label={`${figure.hit} of ${figure.of}`} role="img">
      {Array.from({length: figure.of}, (_, i) => <span key={i} className={i < figure.hit ? "hit" : undefined} style={{"--i": i} as React.CSSProperties}/>)}
    </div>;
  const fmt = (v: number) => (figure.unit === "%" ? v.toFixed(1) + "%" : v.toFixed(2) + figure.unit);
  return <div ref={ref} className="lab-fig lab-bars">
    {figure.rows.map(([label, value], i) => <div key={label} className={i === 0 ? "hit" : undefined} style={{"--i": i, "--w": value / figure.max} as React.CSSProperties}>
      <span>{label}</span><b>{fmt(value)}</b><i aria-hidden="true"/>
    </div>)}
  </div>;
}
