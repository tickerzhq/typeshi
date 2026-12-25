import { STROKES, strokePath } from "@/lib/marks";

const PATHS = STROKES.map(strokePath);
const PITS = [0, 1, 2, 3, 5, 6, 7, 8].map((p) => [((p % 3) - 1) * 0.62, (Math.floor(p / 3) - 1) * 0.62]);

/** A small tablet with eight bits pressed in it: as one mark, or as the eight lights they stand for. */
export default function Tablet({ bits, kind = "bone", lights = false, className = "" }: { bits: number; kind?: "bone" | "clay" | "basalt"; lights?: boolean; className?: string }) {
  return (
    <span className={`tablet ${className}`} data-kind={kind} aria-hidden="true">
      <svg viewBox="-1.7 -1.7 3.4 3.4">
        {lights
          ? PITS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={(bits >> (7 - i)) & 1 ? 0.24 : 0.07} />)
          : PATHS.map((d, i) => ((bits >> i) & 1 ? <path key={i} d={d} /> : null))}
      </svg>
    </span>
  );
}
