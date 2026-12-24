"use client";
import {useEffect, useRef} from "react";

const across = 160;

// The program itself: one cell for each of its bytes, in order, darker for a larger byte. The bytes that differ
// between the days are marked.
export default function Bytes({program, marked, label}: {program: Uint8Array; marked: number[]; label: string}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, scale = 4;
    canvas.width = across * scale;
    canvas.height = Math.ceil(program.length / across) * scale;
    const ink = canvas.getContext("2d")!, style = getComputedStyle(canvas);
    const cell = (i: number, grow = 0) => ink.fillRect((i % across - grow) * scale, (Math.floor(i / across) - grow) * scale, (1 + 2 * grow) * scale, (1 + 2 * grow) * scale);
    ink.fillStyle = style.color;
    program.forEach((b, i) => { ink.globalAlpha = b / 255 * 0.7; cell(i); });
    ink.globalAlpha = 1;
    ink.fillStyle = style.getPropertyValue("--tk-plum-text");
    for (const i of marked) cell(i, 1);
  }, [program, marked]);
  return <canvas ref={ref} role="img" aria-label={label}/>;
}
